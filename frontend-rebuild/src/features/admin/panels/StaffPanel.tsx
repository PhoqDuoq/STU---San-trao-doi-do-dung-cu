import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import { errorText, type Envelope } from '@/shared/api';
import {
  Avatar, Badge, BlockError, Btn, Card, ConfirmDialog, EmptyState, PageHeader, Pagination, SearchInput, Segmented,
  Switch, TableSkeleton, Toolbar, formatDate, usePagination, useToast, useUrlParam,
} from '../adminUi';
import { ADMIN_API, type AdminDataApi } from '../useAdminData';
import type { AdminUserRow, ListingStats, ReportStats } from './types';
import { fold, roleOf } from './status';
import { CreateModeratorModal } from './CreateModeratorModal';

/** Khoảng ngày lớn nhất API thống kê cho phép; "Việc đã xử lý" tính trong khoảng này. */
const WORK_DAYS = 30;
const isOn = (u: AdminUserRow) => (u.accountStatus || '').toUpperCase() === 'ACTIVE';

type Work = { done: number; last?: string };

export function StaffPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [tab, setTab] = useUrlParam('status', 'ALL');
  const [query, setQuery] = useUrlParam('q');
  const [createOpen, setCreateOpen] = useState(false);
  const [target, setTarget] = useState<AdminUserRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [work, setWork] = useState<Map<number, Work> | null>(null);
  const [workError, setWorkError] = useState('');

  const staff = useMemo(() => admin.data.staff.filter((u) => roleOf(u.roles) === 'MODERATOR'), [admin.data.staff]);

  // Hai nguồn: lượt duyệt tin (listing-service) và báo cáo đã xử lý (moderation-service).
  const loadWork = useCallback(async () => {
    setWorkError('');
    try {
      const [l, r] = await Promise.all([
        protectedApi.get<Envelope<ListingStats>>(ADMIN_API.listingStats, { params: { days: WORK_DAYS } }),
        protectedApi.get<Envelope<ReportStats>>(ADMIN_API.reportStats, { params: { days: WORK_DAYS } }),
      ]);
      const m = new Map<number, Work>();
      const add = (id: number, n: number, at: string) => {
        const w = m.get(id) || { done: 0 };
        m.set(id, { done: w.done + n, last: !w.last || at > w.last ? at : w.last });
      };
      l.data.data.byModerator.forEach((x) => add(x.moderatorId, x.reviewed, x.lastReviewedAt));
      r.data.data.byModerator.forEach((x) => add(x.moderatorId, x.resolved, x.lastResolvedAt));
      setWork(m);
    } catch (err) {
      setWorkError(errorText(err));
    }
  }, []);
  useEffect(() => { void loadWork(); }, [loadWork]);

  const hits = useMemo(() => {
    const q = fold(query.trim());
    return q ? staff.filter((u) => fold(`${u.fullName} ${u.email}`).includes(q)) : staff;
  }, [staff, query]);
  const shown = tab === 'ALL' ? hits : hits.filter((u) => (tab === 'ON') === isOn(u));
  const pager = usePagination(shown, 12, `${tab}|${query}`);

  const toggle = async () => {
    if (!target) return;
    const activate = !isOn(target);
    setBusy(true);
    try {
      const res = await protectedApi.patch<Envelope<AdminUserRow>>(ADMIN_API.userStatus(target.id), null, {
        params: { active: activate, ...(activate ? {} : { reason: t('adminUI.staffOffReason') }) },
      });
      const next = { ...target, ...(res.data?.data || {}), accountStatus: res.data?.data?.accountStatus || (activate ? 'ACTIVE' : 'LOCKED') };
      admin.patch('staff', (list) => list.map((u) => (u.id === target.id ? next : u)));
      admin.patch('users', (list) => list.map((u) => (u.id === target.id ? next : u)));
      toast('success', activate ? t('adminUI.staffOnDone', { name: target.fullName }) : t('adminUI.staffOffDone', { name: target.fullName }));
      setTarget(null);
      void admin.reload(['accountLogs']);
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const workCell = (u: AdminUserRow, pick: (w: Work) => string) => {
    if (workError) return '—';
    const w = work?.get(u.id);
    return work ? (w ? pick(w) : t('adminUI.noneYet')) : '…';
  };

  return (
    <>
      <PageHeader
        description={t('adminUI.staffSubtitle', { days: WORK_DAYS })}
        actions={<Btn variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setCreateOpen(true)}>{t('adminUI.createAccount')}</Btn>}
      />
      <Card flush>
        <Segmented
          label={t('adminUI.status')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'ALL', label: t('adminUI.all'), count: hits.length },
            { value: 'ON', label: t('adminUI.staffOn'), count: hits.filter(isOn).length },
            { value: 'OFF', label: t('adminUI.staffOff'), count: hits.filter((u) => !isOn(u)).length },
          ]}
        />
        <Toolbar><SearchInput value={query} onChange={setQuery} placeholder={t('adminUI.searchStaff')} /></Toolbar>
        {admin.errors.staff && <BlockError message={admin.errors.staff} onRetry={() => void admin.reload(['staff'])} />}
        {workError && <BlockError message={`${t('adminUI.workStatsError')}: ${workError}`} onRetry={() => void loadWork()} />}

        {admin.isLoading('staff') && !staff.length ? <TableSkeleton cols={5} /> : shown.length === 0 ? (
          <EmptyState title={staff.length ? t('adminUI.noData') : t('adminUI.noStaffYet')} />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.colStaff')}</th>
                    <th>{t('adminUI.status')}</th>
                    <th className="num">{t('adminUI.colDone')}</th>
                    <th>{t('adminUI.colLastActive')}</th>
                    <th><span className="sr-only">{t('adminUI.actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((u) => (
                    <tr key={u.id}>
                      <td data-label={t('adminUI.colStaff')}>
                        <div className="adm-who"><Avatar name={u.fullName} src={u.avatarUrl} size={32} off={!isOn(u)} /><div><strong>{u.fullName}</strong><small>{u.email}</small></div></div>
                      </td>
                      <td data-label={t('adminUI.status')}>{isOn(u) ? <Badge tone="success">{t('adminUI.staffOn')}</Badge> : <Badge tone="neutral">{t('adminUI.staffOff')}</Badge>}</td>
                      <td data-label={t('adminUI.colDone')} className="num">{workCell(u, (w) => String(w.done))}</td>
                      <td data-label={t('adminUI.colLastActive')} className="adm-nowrap">{workCell(u, (w) => formatDate(w.last, true))}</td>
                      <td>
                        <div className="adm-row">
                          <Switch checked={isOn(u)} onChange={() => setTarget(u)} label={t('adminUI.staffSwitch', { name: u.fullName })} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={pager.page} totalPages={pager.totalPages} total={pager.total} pageSize={pager.pageSize} onChange={pager.setPage} />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={!!target}
        busy={busy}
        tone={target && isOn(target) ? 'danger' : 'primary'}
        title={target && isOn(target) ? t('adminUI.staffOffTitle', { name: target.fullName }) : t('adminUI.staffOnTitle', { name: target?.fullName })}
        message={target && isOn(target) ? t('adminUI.staffOffWarning') : t('adminUI.staffOnWarning')}
        confirmLabel={target && isOn(target) ? t('adminUI.staffOffBtn') : t('adminUI.staffOnBtn')}
        onCancel={() => setTarget(null)}
        onConfirm={() => void toggle()}
      />

      <CreateModeratorModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(u) => {
          admin.patch('staff', (list) => [u, ...list]);
          toast('success', t('adminUI.moderatorCreated', { name: u.fullName }));
          setCreateOpen(false);
          void admin.reload(['staff', 'users', 'accountLogs']);
        }}
      />
    </>
  );
}
