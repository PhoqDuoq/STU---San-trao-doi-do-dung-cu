// Khung chung của trang quản trị và trang kiểm duyệt: kiểm tra quyền, thanh bên, thanh đầu trang.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut, ShieldCheck, type LucideIcon } from 'lucide-react';
import { clearSession, protectedApi, sessionGeneration } from '@/features/session/client';
import { LanguageSwitcher } from '@/shared/LanguageSwitcher';
import { Avatar } from './adminUi';

/** Khung dùng chung của trang admin và trang kiểm duyệt: menu trái, thanh đầu trang, menu tài khoản. */

export interface ShellNavItem<K extends string> { key: K; label: string; icon: LucideIcon; count?: number }
export interface ShellNavGroup<K extends string> { label: string; items: Array<ShellNavItem<K>> }

/** Màn chờ phiên đăng nhập, hoặc chặn người không đủ quyền. */
export function AdmGate({ loading, guest, redirect, title, message }: {
  loading?: boolean; guest?: boolean; redirect: string; title: string; message: string;
}) {
  const { t } = useTranslation();
  if (loading) return <div className="adm-gate" role="status"><span className="adm-spinner" />{t('adminUI.loading')}</div>;
  return (
    <div className="adm-gate">
      <div className="adm-gate-card" role="alert">
        <span className="adm-gate-icon"><ShieldCheck size={28} aria-hidden="true" /></span>
        <h1>{title}</h1>
        <p>{message}</p>
        <div className="adm-gate-actions">
          {guest && <Link className="adm-btn adm-btn-primary" to={`/login?redirect=${encodeURIComponent(redirect)}`}>{t('adminUI.loginToContinue')}</Link>}
          <Link className="adm-btn adm-btn-secondary" to="/">{t('adminUI.backHome')}</Link>
        </div>
      </div>
    </div>
  );
}

export function AdmShell<K extends string>({
  collapsed, brandLabel, navLabel, groups, active, onNav, navExtra, sidebarFoot, title, search, actions, userName, roleLabel, menu, contentKey, children,
}: {
  collapsed: boolean;
  brandLabel: string;
  navLabel: string;
  groups: Array<ShellNavGroup<K>>;
  active: K;
  onNav: (key: K) => void;
  /** Mục thêm ở cuối menu (vd. nút mở ngăn tuỳ biến). */
  navExtra?: ReactNode;
  sidebarFoot?: ReactNode;
  title: string;
  search?: ReactNode;
  actions?: ReactNode;
  userName: string;
  roleLabel: string;
  /** Các mục trong menu tài khoản; nhận hàm đóng menu. Đăng xuất luôn có ở cuối. */
  menu: (close: () => void) => ReactNode;
  contentKey: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const onOutside = (e: PointerEvent) => { if (!accountRef.current?.contains(e.target as Node)) setAccountOpen(false); };
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAccountOpen(false); };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [accountOpen]);

  const handleLogout = async () => {
    setAccountOpen(false);
    const origin = sessionGeneration();
    try { await protectedApi.post('/api/v1/auth/logout'); } catch { /* ignore */ } finally {
      clearSession(origin);
      window.location.href = '/login';
    }
  };
  const home = groups[0]?.items[0]?.key;

  return (
    <div className={`adm ${collapsed ? 'is-collapsed' : ''}`}>
      <aside className="adm-sidebar" aria-label={navLabel}>
        <button type="button" className="adm-brand" aria-label={brandLabel} onClick={() => home && onNav(home)}>
          <img className="adm-brand-logo" src="/logo-header.png" alt="" width={97} height={50} />
          <img className="adm-brand-mark" src="/logo.png" alt="" width={36} height={36} />
        </button>

        <nav className="adm-nav" aria-label={navLabel}>
          {groups.map((g, gi) => (
            <div className="adm-nav-group" key={g.label}>
              {gi > 0 && <p className="adm-nav-label">{g.label}</p>}
              {g.items.map(({ key, label, icon: Icon, count }) => (
                <button
                  key={key}
                  type="button"
                  className={`adm-nav-item ${active === key ? 'active' : ''}`}
                  aria-current={active === key ? 'page' : undefined}
                  title={collapsed ? label : undefined}
                  onClick={() => onNav(key)}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span className="adm-nav-text">{label}</span>
                  {!!count && <span className="adm-nav-count">{count}</span>}
                </button>
              ))}
            </div>
          ))}
          {navExtra}
        </nav>
        {sidebarFoot && <div className="adm-sidebar-foot">{sidebarFoot}</div>}
      </aside>

      <div className="adm-main-col">
        <header className="adm-topbar">
          <h1>{title}</h1>
          {search}
          <div className="adm-topbar-actions">
            {actions}
            <LanguageSwitcher />
            <Link to="/" className="adm-pill adm-home-link">{t('adminUI.backToShop')}</Link>
            <div ref={accountRef} className="adm-account">
              <button type="button" className="adm-account-btn" onClick={() => setAccountOpen((v) => !v)} aria-expanded={accountOpen} aria-haspopup="menu" aria-label={t('adminUI.account')}>
                <Avatar name={userName} size={32} />
              </button>
              {accountOpen && (
                <div className="adm-menu" role="menu">
                  <div className="adm-menu-head">
                    <Avatar name={userName} size={44} />
                    <div><strong>{userName}</strong><small>{roleLabel}</small></div>
                  </div>
                  {menu(() => setAccountOpen(false))}
                  <div className="adm-menu-sep" />
                  <button role="menuitem" type="button" className="adm-menu-item danger" onClick={() => void handleLogout()}>
                    <LogOut size={16} aria-hidden="true" /><span>{t('nav.signOut')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="adm-content adm-screen" key={contentKey}>
          {children}
        </div>
      </div>
    </div>
  );
}
