import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Heart, LogOut, MessageCircle, Newspaper, Settings, ShieldAlert, ShieldCheck, UserRound } from 'lucide-react';
import { useSession } from './Session';
import { clearSession, protectedApi, sessionGeneration } from './client';
import { useUnreadChatSenders } from '@/features/chat/api';
import { useUnseenRejectedListingsCount } from '@/features/listings/ownerApi';

const isStaffRole = (roles: string[] | undefined) => (roles ?? []).some((role) => role === 'ADMIN' || role === 'MODERATOR' || role === 'ROLE_ADMIN' || role === 'ROLE_MODERATOR');
const isAdminRole = (roles: string[] | undefined) => (roles ?? []).some((role) => role === 'ADMIN' || role === 'ROLE_ADMIN');

export function AccountMenu() {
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
        aria-label="Tài khoản"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <UserRound size={20} aria-hidden="true" />
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <nav id={id} className="account-popover" aria-label="Tiện ích tài khoản">
          <div className="account-menu-intro">
            <span className="chat-avatar">
              <UserRound aria-hidden="true" />
            </span>
            <strong>{session.user?.fullName || 'Mua lại tốt, trao tiếp vui.'}</strong>
            {session.status === 'authenticated' ? (
              <Link to="/account">Xem tài khoản</Link>
            ) : (
              <div>
                <Link className="button" to="/register">
                  Tạo tài khoản
                </Link>
                <Link className="button primary" to="/login">
                  Đăng nhập
                </Link>
              </div>
            )}
          </div>
          <div className="account-menu-links">
            <Link to="/favorites">
              <Heart size={17} aria-hidden="true" />
              Tin đã lưu
            </Link>
            <Link to="/my-listings">
              <Newspaper size={17} aria-hidden="true" />
              <span>Quản lý tin đăng</span>
              {unseenRejectedListings > 0 && (
                <span className="menu-unread-badge" aria-label={`${unseenRejectedListings} tin đăng bị từ chối hoặc gỡ`}>
                  {unseenRejectedListings > 99 ? '99+' : unseenRejectedListings}
                </span>
              )}
            </Link>
            <Link to="/chat">
              <MessageCircle size={17} aria-hidden="true" />
              <span>Trò chuyện</span>
              {unreadChatSenders > 0 && (
                <span className="menu-unread-badge" aria-label={`${unreadChatSenders} người nhắn tin chưa đọc`}>
                  {unreadChatSenders > 99 ? '99+' : unreadChatSenders}
                </span>
              )}
            </Link>
            {canManage && (
              <Link to="/moderator">
                <ShieldAlert size={17} aria-hidden="true" />
                Bàn làm việc Kiểm duyệt
              </Link>
            )}
            {isAdmin && (
              <Link to="/admin">
                <ShieldCheck size={17} aria-hidden="true" />
                Trang quản lý admin
              </Link>
            )}
          </div>
          <div className="account-menu-links">
            <Link to="/account/profile">
              <Settings size={17} aria-hidden="true" />
              Chỉnh sửa hồ sơ
            </Link>
            <Link to="/safety">
              <ShieldCheck size={17} aria-hidden="true" />
              Mua bán an toàn
            </Link>
            <Link to="/account">
              <UserRound size={17} aria-hidden="true" />
              Tài khoản của tôi
            </Link>
            {session.status === 'authenticated' && (
              <button
                type="button"
                onClick={handleLogout}
                className="logout-menu-item"
              >
                <LogOut size={17} aria-hidden="true" />
                Đăng xuất
              </button>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
