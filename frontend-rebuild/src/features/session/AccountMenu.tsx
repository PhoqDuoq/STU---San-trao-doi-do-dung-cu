// Menu tài khoản ở góc phải thanh đầu trang.
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bookmark,
  ChevronDown,
  Heart,
  History,
  LogOut,
  MessageCircle,
  Newspaper,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react';
import { useSession } from './Session';
import { useTranslation } from 'react-i18next';
import { clearSession, protectedApi, sessionGeneration } from './client';
import { useUnreadChatSenders } from '@/features/chat/api';
import { useUnseenRejectedListingsCount } from '@/features/listings/ownerApi';

const isStaffRole = (roles: string[] | undefined) =>
  (roles ?? []).some(
    role => role === 'ADMIN' || role === 'MODERATOR' || role === 'ROLE_ADMIN' || role === 'ROLE_MODERATOR',
  );
const isAdminRole = (roles: string[] | undefined) =>
  (roles ?? []).some(role => role === 'ADMIN' || role === 'ROLE_ADMIN');

export function AccountMenu() {
  const { t } = useTranslation();
  const session = useSession();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname, location.search]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const canManage = isStaffRole(session.user?.roles);
  const isAdmin = isAdminRole(session.user?.roles);
  const unreadChatSenders = useUnreadChatSenders();
  // Lưu hồ sơ xong thì avatar nhỏ ở header nảy (đổi key để chạy lại animation).
  const [bump, setBump] = useState(0);
  useEffect(() => {
    const pop = () => setBump(n => n + 1);
    window.addEventListener('stu:profile-updated', pop);
    return () => window.removeEventListener('stu:profile-updated', pop);
  }, []);
  const avatarUrl = session.user?.avatarUrl;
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
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        className="utility-button account-trigger"
        ref={trigger}
        aria-label={t('nav.account')}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(v => !v)}
      >
        {avatarUrl ? (
          <img key={bump} className={`avatar hdr-av ${bump ? 'pop' : ''}`} src={avatarUrl} alt="" />
        ) : (
          <UserRound size={20} aria-hidden="true" />
        )}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <nav id={id} className="account-popover" aria-label={t('nav.accountMenu')}>
          <div className="account-menu-intro">
            {avatarUrl ? (
              <img className="chat-avatar" src={avatarUrl} alt="" />
            ) : (
              <span className="chat-avatar">
                <UserRound aria-hidden="true" />
              </span>
            )}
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
            <p className="menu-label">{t('nav.utilities')}</p>
            <Link to="/favorites">
              <Heart size={17} aria-hidden="true" />
              {t('nav.savedItems')}
            </Link>
            <Link to="/saved-searches">
              <Bookmark size={17} aria-hidden="true" />
              {t('nav.savedSearches')}
            </Link>
            <Link to="/history">
              <History size={17} aria-hidden="true" />
              {t('nav.viewHistory')}
            </Link>
            <Link to="/account/reviews">
              <Star size={17} aria-hidden="true" />
              {t('nav.myReviews')}
            </Link>
            <p className="menu-label">{t('nav.other')}</p>
            <Link to="/my-listings">
              <Newspaper size={17} aria-hidden="true" />
              <span>{t('nav.manageListings')}</span>
              {unseenRejectedListings > 0 && (
                <span
                  className="menu-unread-badge"
                  aria-label={t('nav.rejectedBadge', { count: unseenRejectedListings })}
                >
                  {unseenRejectedListings > 99 ? '99+' : unseenRejectedListings}
                </span>
              )}
            </Link>
            <Link to="/chat">
              <MessageCircle size={17} aria-hidden="true" />
              <span>{t('nav.messages')}</span>
              {unreadChatSenders > 0 && (
                <span
                  className="menu-unread-badge"
                  aria-label={t('nav.unreadSendersBadge', { count: unreadChatSenders })}
                >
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
            <Link to="/account/profile?tab=account">
              <Settings size={17} aria-hidden="true" />
              {t('profile.tabAccount')}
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
              <button type="button" onClick={handleLogout} className="logout-menu-item">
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
