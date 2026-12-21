import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Heart, LogOut, MessageCircle, Newspaper, Settings, ShieldAlert, ShieldCheck, UserRound } from 'lucide-react';
import { useSession } from './Session';
import { useTranslation } from 'react-i18next';
import { clearSession, protectedApi, sessionGeneration } from './client';
import { useUnreadChatSenders } from '@/features/chat/api';
import { useUnseenRejectedListingsCount } from '@/features/listings/ownerApi';

const isStaffRole = (roles: string[] | undefined) => (roles ?? []).some((role) => role === 'ADMIN' || role === 'MODERATOR' || role === 'ROLE_ADMIN' || role === 'ROLE_MODERATOR');
const isAdminRole = (roles: string[] | undefined) => (roles ?? []).some((role) => role === 'ADMIN' || role === 'ROLE_ADMIN');

export function AccountMenu() {
  const { t } = useTranslation();
  const session = useSession(); const [open, setOpen] = useState(false); const wrapper = useRef<HTMLDivElement>(null); const trigger = useRef<HTMLButtonElement>(null); const id = useId(); const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname, location.search]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!wrapper.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  const canManage = isStaffRole(session.user?.roles);
  const isAdmin = isAdminRole(session.user?.roles);
  const unreadChatSenders = useUnreadChatSenders();
  const unseenRejectedListings = useUnseenRejectedListingsCount();

  const handleLogout = async () => {
    setOpen(false);
    const origin = sessionGeneration();
    try {
      await protectedApi.post('/api/v1/auth/logout');
    } catch {
      // Ignore network errors
    } finally {
      clearSession(origin);
      window.location.href = '/login';
    }
  };

  return (
    <div
      className="account-menu"
      ref={wrapper}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        className="utility-button account-trigger"
        ref={trigger}
        aria-label={t('nav.account')}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <UserRound size={20} aria-hidden="true" />
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <nav id={id} className="account-popover" aria-label={t('nav.accountMenu')}>
          <div className="account-menu-intro">
            <span className="chat-avatar">
              <UserRound aria-hidden="true" />
            </span>
            <strong>{session.user?.fullName || t('nav.accountIntro')}</strong>
            {session.status === 'authenticated' ? (
              <Link to="/account">{t('nav.viewAccount')}</Link>
            ) : (
              <div>
                <Link className="button" to="/register">
                  {t('nav.signUp')}
                </Link>
                <Link className="button primary" to="/login">
                  {t('nav.signIn')}
                </Link>
              </div>
            )}
          </div>
          <div className="account-menu-links">
            <Link to="/favorites">
              <Heart size={17} aria-hidden="true" />
              {t('nav.savedItems')}
            </Link>
            <Link to="/my-listings">
              <Newspaper size={17} aria-hidden="true" />
              <span>{t('nav.manageListings')}</span>
              {unseenRejectedListings > 0 && (
                <span className="menu-unread-badge" aria-label={t('nav.rejectedBadge', { count: unseenRejectedListings })}>
                  {unseenRejectedListings > 99 ? '99+' : unseenRejectedListings}
                </span>
              )}
            </Link>
            <Link to="/chat">
              <MessageCircle size={17} aria-hidden="true" />
              <span>{t('nav.messages')}</span>
              {unreadChatSenders > 0 && (
                <span className="menu-unread-badge" aria-label={t('nav.unreadSendersBadge', { count: unreadChatSenders })}>
                  {unreadChatSenders > 99 ? '99+' : unreadChatSenders}
                </span>
              )}
            </Link>
            {canManage && (
              <Link to="/moderator">
                <ShieldAlert size={17} aria-hidden="true" />
                {t('nav.moderatorWorkspace')}
              </Link>
            )}
            {isAdmin && (
              <Link to="/admin">
                <ShieldCheck size={17} aria-hidden="true" />
                {t('nav.adminDashboard')}
              </Link>
            )}
          </div>
          <div className="account-menu-links">
            <Link to="/account/profile">
              <Settings size={17} aria-hidden="true" />
              {t('nav.editProfile')}
            </Link>
            <Link to="/safety">
              <ShieldCheck size={17} aria-hidden="true" />
              {t('nav.safeTrading')}
            </Link>
            <Link to="/account">
              <UserRound size={17} aria-hidden="true" />
              {t('nav.myAccount')}
            </Link>
            {session.status === 'authenticated' && (
              <button
                type="button"
                onClick={handleLogout}
                className="logout-menu-item"
              >
                <LogOut size={17} aria-hidden="true" />
                {t('nav.signOut')}
              </button>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
