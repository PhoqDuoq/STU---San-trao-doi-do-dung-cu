import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  FolderTree,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  RefreshCw,
  Settings,
  ShieldCheck,
  Store,
  UserRound,
  Users,
} from 'lucide-react';
import { useSession } from '@/features/session/Session';
import { clearSession, protectedApi, sessionGeneration } from '@/features/session/client';
import { LanguageSwitcher } from '@/shared/LanguageSwitcher';
import { LanguageSettingsPanel } from './LanguageSettingsPanel';
import { OverviewPanel } from './panels/OverviewPanel';
import { UsersPanel } from './panels/UsersPanel';
import { CategoriesPanel } from './panels/CategoriesPanel';
import { AuditLogsPanel } from './panels/AuditLogsPanel';
import { BillingPanel } from './panels/BillingPanel';
import type { AdminSectionKey } from './panels/types';
import { Avatar, Btn, ToastProvider } from './adminUi';
import { useAdminData } from './useAdminData';
import '@fontsource/fira-sans/vietnamese-400.css';
import '@fontsource/fira-sans/vietnamese-500.css';
import '@fontsource/fira-sans/vietnamese-600.css';
import '@fontsource/fira-sans/vietnamese-700.css';
import '@fontsource/fira-sans/latin-400.css';
import '@fontsource/fira-sans/latin-500.css';
import '@fontsource/fira-sans/latin-600.css';
import '@fontsource/fira-sans/latin-700.css';
import '@fontsource/fira-code/latin-400.css';
import '@fontsource/fira-code/latin-500.css';
import './admin.css';

const SECTIONS: AdminSectionKey[] = ['overview', 'users', 'categories', 'audit-logs', 'billing', 'languages'];
const COLLAPSE_KEY = 'stu_admin_sidebar_collapsed';

function isAdminRole(roles: unknown): boolean {
  return Array.isArray(roles) && roles.some((r) => r === 'ADMIN' || r === 'ROLE_ADMIN');
}

export function AdminDashboardPage() {
  const { t } = useTranslation();
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') as AdminSectionKey | null;
  const active: AdminSectionKey = tab && SECTIONS.includes(tab) ? tab : 'overview';

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
  });
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const admin = useAdminData();
  const allowed = session.status === 'authenticated' && isAdminRole(session.user?.roles);

  useEffect(() => {
    if (allowed) void admin.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);

  useEffect(() => {
    try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ }
  }, [collapsed]);

  useEffect(() => {
    if (!accountOpen && !mobileOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (accountOpen && !accountRef.current?.contains(e.target as Node)) setAccountOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setAccountOpen(false); setMobileOpen(false); }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [accountOpen, mobileOpen]);

  const navigate = (key: AdminSectionKey) => {
    setParams(key === 'overview' ? {} : { tab: key });
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  };

  const handleLogout = async () => {
    setAccountOpen(false);
    const origin = sessionGeneration();
    try { await protectedApi.post('/api/v1/auth/logout'); } catch { /* ignore */ } finally {
      clearSession(origin);
      window.location.href = '/login';
    }
  };

  if (session.status === 'loading') {
    return <div className="adm-gate" role="status"><span className="adm-spinner" />{t('adminUI.loading')}</div>;
  }

  if (!allowed) {
    const guest = session.status !== 'authenticated';
    return (
      <div className="adm-gate">
        <div className="adm-gate-card" role="alert">
          <span className="adm-gate-icon"><ShieldCheck size={28} aria-hidden="true" /></span>
          <h1>{t('adminUI.accessDeniedTitle')}</h1>
          <p>{t('adminUI.accessDeniedGuest')}</p>
          <div className="adm-gate-actions">
            {guest && <Link className="adm-btn adm-btn-primary" to="/login?redirect=%2Fadmin">{t('adminUI.loginToContinue')}</Link>}
            <Link className="adm-btn adm-btn-secondary" to="/">{t('adminUI.backHome')}</Link>
          </div>
        </div>
      </div>
    );
  }


  const groups: Array<{ label: string; items: Array<{ key: AdminSectionKey; label: string; icon: typeof Users }> }> = [
    { label: t('adminUI.navGroupGeneral'), items: [{ key: 'overview', label: t('admin.overview'), icon: LayoutDashboard }] },
    {
      label: t('adminUI.navGroupManage'),
      items: [
        { key: 'users', label: t('admin.users'), icon: Users },
        { key: 'categories', label: t('admin.categories'), icon: FolderTree },
        { key: 'billing', label: t('admin.orders'), icon: ReceiptText },
      ],
    },
    {
      label: t('adminUI.navGroupOperations'),
      items: [
        { key: 'audit-logs', label: t('admin.auditLogs'), icon: History },
      ],
    },
    { label: t('adminUI.navGroupSystem'), items: [{ key: 'languages', label: t('admin.languages'), icon: Globe }] },
  ];
  const activeLabel = groups.flatMap((g) => g.items).find((i) => i.key === active)?.label ?? '';
  const userName = session.user?.fullName || 'Admin';
  const synced = admin.lastSynced?.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  return (
    <ToastProvider>
      <div className={`adm ${collapsed ? 'is-collapsed' : ''}`}>
        <aside className={`adm-sidebar ${mobileOpen ? 'mobile-open' : ''}`} aria-label={t('admin.systemAdmin')}>
          <div className="adm-brand">
            <Link to="/admin" className="adm-brand-link" onClick={() => navigate('overview')}>
              <span className="adm-brand-mark">S</span>
              <span className="adm-brand-text">
                <strong>STU Marketplace</strong>
                <small>{t('adminUI.adminConsole')}</small>
              </span>
            </Link>
          </div>

          <nav className="adm-nav">
            {groups.map((g) => (
              <div className="adm-nav-group" key={g.label}>
                <p className="adm-nav-label">{g.label}</p>
                {g.items.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    className={`adm-nav-item ${active === key ? 'active' : ''}`}
                    aria-current={active === key ? 'page' : undefined}
                    title={collapsed ? label : undefined}
                    onClick={() => navigate(key)}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span className="adm-nav-text">{label}</span>
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <div className="adm-sidebar-foot">
            <Link to="/" className="adm-nav-item" title={collapsed ? t('admin.backToStore') : undefined}>
              <Store size={18} aria-hidden="true" />
              <span className="adm-nav-text">{t('admin.backToStore')}</span>
            </Link>
            <button type="button" className="adm-nav-item adm-collapse-btn" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? t('adminUI.expandSidebar') : t('adminUI.collapseSidebar')}>
              {collapsed ? <ChevronsRight size={18} aria-hidden="true" /> : <ChevronsLeft size={18} aria-hidden="true" />}
              <span className="adm-nav-text">{t('adminUI.collapseSidebar')}</span>
            </button>
          </div>
        </aside>

        {mobileOpen && <div className="adm-scrim" onClick={() => setMobileOpen(false)} aria-hidden="true" />}

        <div className="adm-main-col">
          <header className="adm-topbar">
            <button type="button" className="adm-icon-btn adm-mobile-only" aria-label={t('adminUI.openMenu')} aria-expanded={mobileOpen} onClick={() => setMobileOpen((v) => !v)}>
              <Menu size={20} />
            </button>
            <nav className="adm-breadcrumb" aria-label="Breadcrumb">
              <span>{t('adminUI.adminConsole')}</span>
              <span aria-hidden="true">/</span>
              <strong>{activeLabel}</strong>
            </nav>

            <div className="adm-topbar-actions">
              {synced && <span className="adm-sync-meta">{t('adminUI.syncedAt', { time: synced })}</span>}
              <Btn
                variant="ghost"
                size="sm"
                onClick={() => void admin.reload()}
                disabled={admin.anyLoading}
                icon={<RefreshCw size={15} className={admin.anyLoading ? 'adm-spin' : ''} aria-hidden="true" />}
                aria-label={t('adminUI.sync')}
              >
                <span className="adm-hide-sm">{t('adminUI.sync')}</span>
              </Btn>
              <LanguageSwitcher />
              <div ref={accountRef} className="adm-account">
                <button type="button" className="adm-account-btn" onClick={() => setAccountOpen((v) => !v)} aria-expanded={accountOpen} aria-haspopup="menu">
                  <Avatar name={userName} size={32} />
                  <span className="adm-account-meta">
                    <strong>{userName}</strong>
                    <small>{t('adminUI.roleBadge')}</small>
                  </span>
                </button>
                {accountOpen && (
                  <div className="adm-menu" role="menu">
                    <div className="adm-menu-head">
                      <strong>{userName}</strong>
                      <small>{session.user?.email}</small>
                    </div>
                    <Link role="menuitem" to="/" className="adm-menu-item" onClick={() => setAccountOpen(false)}>
                      <Store size={16} aria-hidden="true" /><span>{t('admin.backToStore')}</span><ExternalLink size={13} className="adm-menu-trail" aria-hidden="true" />
                    </Link>
                    <Link role="menuitem" to="/moderator" className="adm-menu-item" onClick={() => setAccountOpen(false)}>
                      <ShieldCheck size={16} aria-hidden="true" /><span>{t('nav.moderatorWorkspace')}</span>
                    </Link>
                    <div className="adm-menu-sep" />
                    <Link role="menuitem" to="/account/profile" className="adm-menu-item" onClick={() => setAccountOpen(false)}>
                      <Settings size={16} aria-hidden="true" /><span>{t('nav.editProfile')}</span>
                    </Link>
                    <Link role="menuitem" to="/account" className="adm-menu-item" onClick={() => setAccountOpen(false)}>
                      <UserRound size={16} aria-hidden="true" /><span>{t('nav.myAccount')}</span>
                    </Link>
                    <div className="adm-menu-sep" />
                    <button role="menuitem" type="button" className="adm-menu-item danger" onClick={() => void handleLogout()}>
                      <LogOut size={16} aria-hidden="true" /><span>{t('nav.signOut')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="adm-content" key={active}>
            {active === 'overview' && <OverviewPanel admin={admin} onNavigate={navigate} userName={userName} />}
            {active === 'users' && <UsersPanel admin={admin} currentUserId={session.user?.id} />}
            {active === 'categories' && <CategoriesPanel admin={admin} />}
            {active === 'billing' && <BillingPanel admin={admin} />}
            {active === 'audit-logs' && <AuditLogsPanel admin={admin} />}
            {active === 'languages' && <LanguageSettingsPanel />}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
