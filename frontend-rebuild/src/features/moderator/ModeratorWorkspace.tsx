// Trang /moderator: chọn màn trên thanh bên rồi hiện panel tương ứng trong thư mục panels/.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ban, FileText, Flag, History, LayoutDashboard, RefreshCw, Settings, SlidersHorizontal, Store, UserRound } from 'lucide-react';
import { useSession } from '@/features/session/Session';
import { errorText } from '@/shared/api';
import { AdmGate, AdmShell } from '@/features/admin/AdmShell';
import { Btn, ToastProvider } from '@/features/admin/adminUi';
import { SuggestSearch } from '@/features/admin/QuickSearch';
import { fold, parseRange } from '@/features/admin/panels/status';
import { useAdminData, type ResourceKey } from '@/features/admin/useAdminData';
import '@/features/admin/admin.css';
import { getKeywords } from './moderatorApi';
import { useModeratorPrefs } from './moderatorPrefs';
import { useQueues } from './useQueues';
import type { Keyword } from './types';
import type { ModCtx } from './panels/ctx';
import { Overview } from './panels/Overview';
import { ListingsReview } from './panels/ListingsReview';
import { ReportsPanel, caseTitle, toCases } from './panels/ReportsPanel';
import { KeywordsPanel } from './panels/KeywordsPanel';
import { LogsPanel } from './panels/LogsPanel';
import { TuneDrawer } from './panels/TuneDrawer';
import './moderator.css';

export const MOD_SCREENS = ['overview', 'listings', 'reports', 'keywords', 'logs'] as const;
export type ModScreen = typeof MOD_SCREENS[number];
const STAFF_DATA: ResourceKey[] = ['users', 'moderationLogs', 'listingLogs', 'listingStats', 'reportStats'];

const isStaff = (roles: unknown) => Array.isArray(roles) && roles.some((r) => ['ADMIN', 'ROLE_ADMIN', 'MODERATOR', 'ROLE_MODERATOR'].includes(r));
const isAdmin = (roles: unknown) => Array.isArray(roles) && roles.some((r) => r === 'ADMIN' || r === 'ROLE_ADMIN');

export function ModeratorWorkspace() {
  const { t } = useTranslation();
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const allowed = session.status === 'authenticated' && isStaff(session.user?.roles);
  const userId = allowed ? session.user?.id : undefined;
  const { prefs, update, reset, syncFailed } = useModeratorPrefs(userId);
  const tab = params.get('tab') as ModScreen | null;
  const active: ModScreen = tab && MOD_SCREENS.includes(tab) ? tab : 'overview';

  const admin = useAdminData(active === 'overview' ? parseRange(params.get('days')) : 14);
  const queues = useQueues();
  const [keywords, setKeywords] = useState<Keyword[] | null>(null);
  const [keywordsError, setKeywordsError] = useState<string>();
  const loadKeywords = useCallback(() => {
    setKeywordsError(undefined);
    getKeywords().then(setKeywords, (err) => setKeywordsError(errorText(err)));
  }, []);
  const reloadAll = useCallback(() => {
    void admin.reload(STAFF_DATA);
    void queues.reload();
    loadKeywords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadKeywords]);
  useEffect(() => { if (allowed) reloadAll(); }, [allowed, reloadAll]);

  const [tuneOpen, setTuneOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { pending, reports, openDeals, closedDeals } = queues.data;
  const hits = useMemo(() => {
    const f = fold(query.trim());
    if (!f) return [];
    const listingHits = (pending?.items || []).filter((l) => fold(`${l.title} ${l.id}`).includes(f))
      .map((l) => ({ key: `l${l.id}`, text: l.title, kind: t('moderator.nav.listings'), to: { tab: 'listings', id: String(l.id) } }));
    const caseHits = toCases(reports?.items || [], openDeals?.items || [], closedDeals?.items || []).map((c) => {
      const title = caseTitle(c, queues.listings, admin.data.users, t);
      return { key: c.key, text: title, kind: t('moderator.nav.reports'), to: { tab: 'reports', filter: c.status, id: c.key }, find: `${title} ${c.kind === 'deal' ? c.deal.transactionCode : ''}` };
    }).filter((h) => fold(h.find).includes(f));
    return [...listingHits, ...caseHits].slice(0, 6);
  }, [query, pending, reports, openDeals, closedDeals, queues.listings, admin.data.users, t]);

  if (!allowed) {
    return (
      <div data-testid="moderator-access-denied">
        <AdmGate loading={session.status === 'loading'} guest={session.status !== 'authenticated'} redirect="/moderator" title={t('moderator.deniedTitle')} message={t('moderator.deniedMessage')} />
      </div>
    );
  }

  const ctx: ModCtx = {
    queues, admin, keywords, keywordsError, reloadKeywords: loadKeywords, userId: session.user?.id,
    setKeywords: (fn) => setKeywords((list) => fn(list || [])),
    afterChange: (keys) => void admin.reload(keys),
  };
  const go = (key: ModScreen) => {
    setParams(key === 'overview' ? {} : { tab: key });
    window.scrollTo({ top: 0 });
  };
  const reportCount = (reports?.items.filter((r) => r.status === 'PENDING' || r.status === 'INVESTIGATING').length ?? 0) + (openDeals?.total ?? 0);
  const groups = [
    { label: '', items: [{ key: 'overview' as ModScreen, label: t('moderator.nav.overview'), icon: LayoutDashboard }] },
    { label: t('moderator.navGroupQueue'), items: [
      { key: 'listings' as ModScreen, label: t('moderator.nav.listings'), icon: FileText, count: pending?.total },
      { key: 'reports' as ModScreen, label: t('moderator.nav.reports'), icon: Flag, count: reportCount },
    ] },
    { label: t('moderator.navGroupLookup'), items: [
      { key: 'keywords' as ModScreen, label: t('moderator.nav.keywords'), icon: Ban },
      { key: 'logs' as ModScreen, label: t('moderator.nav.logs'), icon: History },
    ] },
  ];
  const userName = session.user?.fullName || t('moderator.roleMod');
  const collapsed = prefs.nav === 'mini';

  return (
    <ToastProvider>
      <div data-testid="moderator-workspace">
        <AdmShell
          collapsed={collapsed}
          brandLabel={t('moderator.brandLabel')}
          navLabel={t('moderator.menuLabel')}
          groups={groups}
          active={active}
          onNav={go}
          navExtra={(
            <div className="adm-nav-group">
            <p className="adm-nav-label">{t('moderator.navGroupSettings')}</p>
            <button type="button" className="adm-nav-item" title={collapsed ? t('moderator.tuneTitle') : undefined} onClick={() => setTuneOpen(true)}>
              <SlidersHorizontal size={18} aria-hidden="true" />
              <span className="adm-nav-text">{t('moderator.tuneTitle')}</span>
            </button>
            </div>
          )}
          title={t(`moderator.nav.${active}`)}
          search={<SuggestSearch placeholder={t('moderator.quickSearch')} value={query} onChange={setQuery} hits={hits} onPick={(h) => { setQuery(''); setParams(h.to); }} />}
          actions={(
            <Btn variant="ghost" size="sm" onClick={reloadAll} disabled={admin.anyLoading}
              icon={<RefreshCw size={15} className={admin.anyLoading ? 'adm-spin' : ''} aria-hidden="true" />} aria-label={t('adminUI.sync')} />
          )}
          userName={userName}
          roleLabel={isAdmin(session.user?.roles) ? t('adminUI.roleBadge') : t('moderator.roleMod')}
          menu={(close) => (
            <>
              <button role="menuitem" type="button" className="adm-menu-item" onClick={() => { close(); setTuneOpen(true); }}>
                <SlidersHorizontal size={16} aria-hidden="true" /><span>{t('moderator.tuneTitle')}</span>
              </button>
              {isAdmin(session.user?.roles) && (
                <Link role="menuitem" to="/admin" className="adm-menu-item" onClick={close}>
                  <LayoutDashboard size={16} aria-hidden="true" /><span>{t('moderator.adminPage')}</span>
                </Link>
              )}
              <Link role="menuitem" to="/" className="adm-menu-item" onClick={close}>
                <Store size={16} aria-hidden="true" /><span>{t('admin.backToStore')}</span>
              </Link>
              <div className="adm-menu-sep" />
              <Link role="menuitem" to="/account/profile" className="adm-menu-item" onClick={close}>
                <Settings size={16} aria-hidden="true" /><span>{t('nav.editProfile')}</span>
              </Link>
              <Link role="menuitem" to="/account" className="adm-menu-item" onClick={close}>
                <UserRound size={16} aria-hidden="true" /><span>{t('nav.myAccount')}</span>
              </Link>
            </>
          )}
          contentKey={active}
        >
          {active === 'overview' && <Overview ctx={ctx} userName={userName} prefs={prefs} onTune={() => setTuneOpen(true)} />}
          {active === 'listings' && <ListingsReview ctx={ctx} />}
          {active === 'reports' && <ReportsPanel ctx={ctx} />}
          {active === 'keywords' && <KeywordsPanel ctx={ctx} />}
          {active === 'logs' && <LogsPanel ctx={ctx} />}
        </AdmShell>
        <TuneDrawer open={tuneOpen} onClose={() => setTuneOpen(false)} prefs={prefs} update={update} reset={reset} syncFailed={syncFailed} />
      </div>
    </ToastProvider>
  );
}
