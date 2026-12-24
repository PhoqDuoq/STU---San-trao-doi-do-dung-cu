// Trang /admin: chọn mục trên thanh bên (?tab=...) rồi hiện panel tương ứng trong thư mục panels/.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  FileText,
  FolderTree,
  Globe,
  History,
  LayoutDashboard,
  Palette,
  ReceiptText,
  RefreshCw,
  Rocket,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { useSession } from '@/features/session/Session';
import { LanguageSettingsPanel } from './LanguageSettingsPanel';
import { OverviewPanel } from './panels/OverviewPanel';
import { UsersPanel } from './panels/UsersPanel';
import { StaffPanel } from './panels/StaffPanel';
import { ListingsPanel } from './panels/ListingsPanel';
import { CategoriesPanel } from './panels/CategoriesPanel';
import { PackagesPanel } from './panels/PackagesPanel';
import { AuditLogsPanel } from './panels/AuditLogsPanel';
import { CleanupPanel } from './panels/CleanupPanel';
import { BillingPanel } from './panels/BillingPanel';
import { AppearancePanel } from './panels/AppearancePanel';
import { QuickSearch } from './QuickSearch';
import { SECTIONS, useAdminPrefs } from './adminPrefs';
import type { AdminSectionKey } from './panels/types';
import { parseRange } from './panels/status';
import { Btn, ToastProvider } from './adminUi';
import { AdmGate, AdmShell } from './AdmShell';
import { useAdminData } from './useAdminData';
import './admin.css';

const COLLAPSE_KEY = 'stu_admin_sidebar_collapsed';

function isAdminRole(roles: unknown): boolean {
  return Array.isArray(roles) && roles.some(r => r === 'ADMIN' || r === 'ROLE_ADMIN');
}

export function AdminDashboardPage() {
  const { t } = useTranslation();
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const allowed = session.status === 'authenticated' && isAdminRole(session.user?.roles);
  // Chỉ admin mới tải/lưu tuỳ biến; người khác không gọi API nào ở đây.
  const {
    prefs,
    update: updatePrefs,
    reset: resetPrefs,
    syncFailed,
  } = useAdminPrefs(allowed ? session.user?.id : undefined);
  const tab = params.get('tab') as AdminSectionKey | null;
  // Không có ?tab= thì mở trang mở đầu admin tự chọn; mục đã ẩn vẫn vào được bằng đường dẫn.
  const active: AdminSectionKey = tab && SECTIONS.includes(tab) ? tab : prefs.home;

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  // Số liệu thống kê lần đầu lấy theo khoảng ngày đang có trên URL của Tổng quan.
  const admin = useAdminData(active === 'overview' ? parseRange(params.get('days')) : 14);

  useEffect(() => {
    if (allowed) void admin.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  const navigate = (key: AdminSectionKey, filters: Record<string, string> = {}) => {
    setParams(key === prefs.home && !Object.keys(filters).length ? {} : { tab: key, ...filters });
    window.scrollTo({ top: 0 });
  };

  if (!allowed) {
    return (
      <AdmGate
        loading={session.status === 'loading'}
        guest={session.status !== 'authenticated'}
        redirect="/admin"
        title={t('adminUI.accessDeniedTitle')}
        message={t('adminUI.accessDeniedGuest')}
      />
    );
  }

  type NavGroup = { label: string; items: Array<{ key: AdminSectionKey; label: string; icon: typeof Users }> };
  const item = (key: AdminSectionKey, icon: typeof Users) => ({ key, label: t(`adminUI.nav.${key}`), icon });
  const groups: NavGroup[] = (
    [
      { label: t('adminUI.navGroupGeneral'), items: [item('overview', LayoutDashboard)] },
      {
        label: t('adminUI.navGroupManage'),
        items: [
          item('users', Users),
          item('staff', ShieldCheck),
          item('listings', FileText),
          item('categories', FolderTree),
        ],
      },
      { label: t('adminUI.navGroupRevenue'), items: [item('packages', Rocket), item('billing', ReceiptText)] },
      {
        label: t('adminUI.navGroupSystem'),
        items: [
          item('audit-logs', History),
          item('cleanup', Trash2),
          item('languages', Globe),
          item('appearance', Palette),
        ],
      },
    ] satisfies NavGroup[]
  ).map(g => ({ ...g, items: [...g.items].sort((a, b) => prefs.order.indexOf(a.key) - prefs.order.indexOf(b.key)) }));
  const shownGroups = groups
    .map(g => ({ ...g, items: g.items.filter(i => !prefs.hidden.includes(i.key)) }))
    .filter(g => g.items.length);
  const activeLabel = groups.flatMap(g => g.items).find(i => i.key === active)?.label ?? '';
  const userName = session.user?.fullName || 'Admin';
  const synced = admin.lastSynced?.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  return (
    <ToastProvider>
      <AdmShell
        collapsed={collapsed}
        brandLabel={t('adminUI.brandLabel')}
        navLabel={t('adminUI.menuLabel')}
        groups={shownGroups}
        active={active}
        onNav={key => navigate(key)}
        sidebarFoot={
          <button
            type="button"
            className="adm-nav-item adm-collapse-btn"
            onClick={() => setCollapsed(v => !v)}
            aria-label={collapsed ? t('adminUI.expandSidebar') : t('adminUI.collapseSidebar')}
          >
            {collapsed ? <ChevronsRight size={18} aria-hidden="true" /> : <ChevronsLeft size={18} aria-hidden="true" />}
            <span className="adm-nav-text">{t('adminUI.collapseSidebar')}</span>
          </button>
        }
        title={activeLabel}
        search={<QuickSearch admin={admin} onPick={(key, q) => navigate(key, { q })} />}
        actions={
          <Btn
            variant="ghost"
            size="sm"
            onClick={() => void admin.reload()}
            disabled={admin.anyLoading}
            icon={<RefreshCw size={15} className={admin.anyLoading ? 'adm-spin' : ''} aria-hidden="true" />}
            aria-label={
              synced ? `${t('adminUI.sync')} · ${t('adminUI.syncedAt', { time: synced })}` : t('adminUI.sync')
            }
            title={synced ? t('adminUI.syncedAt', { time: synced }) : undefined}
          />
        }
        userName={userName}
        roleLabel={t('adminUI.roleBadge')}
        menu={close => (
          <>
            <Link role="menuitem" to="/moderator" className="adm-menu-item" onClick={close}>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>{t('nav.moderatorWorkspace')}</span>
            </Link>
            <Link role="menuitem" to="/" className="adm-menu-item" onClick={close}>
              <Store size={16} aria-hidden="true" />
              <span>{t('admin.backToStore')}</span>
              <ExternalLink size={13} className="adm-menu-trail" aria-hidden="true" />
            </Link>
            <div className="adm-menu-sep" />
            <Link role="menuitem" to="/account/profile" className="adm-menu-item" onClick={close}>
              <Settings size={16} aria-hidden="true" />
              <span>{t('nav.editProfile')}</span>
            </Link>
            <Link role="menuitem" to="/account" className="adm-menu-item" onClick={close}>
              <UserRound size={16} aria-hidden="true" />
              <span>{t('nav.myAccount')}</span>
            </Link>
          </>
        )}
        contentKey={active}
      >
        {active === 'overview' && <OverviewPanel admin={admin} userName={userName} />}
        {active === 'users' && <UsersPanel admin={admin} />}
        {active === 'staff' && <StaffPanel admin={admin} />}
        {active === 'listings' && <ListingsPanel admin={admin} />}
        {active === 'categories' && <CategoriesPanel admin={admin} />}
        {active === 'packages' && <PackagesPanel admin={admin} />}
        {active === 'billing' && <BillingPanel admin={admin} />}
        {active === 'audit-logs' && <AuditLogsPanel admin={admin} />}
        {active === 'cleanup' && <CleanupPanel admin={admin} />}
        {active === 'languages' && <LanguageSettingsPanel />}
        {active === 'appearance' && (
          <AppearancePanel
            prefs={prefs}
            update={updatePrefs}
            reset={resetPrefs}
            groups={groups}
            syncFailed={syncFailed}
          />
        )}
      </AdmShell>
    </ToastProvider>
  );
}
