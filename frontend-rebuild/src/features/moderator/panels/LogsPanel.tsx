import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge, BlockError, Card, EmptyState, PageHeader, Pagination, SearchInput, Segmented, TableSkeleton, Toolbar, formatDate, usePagination, useUrlParam,
} from '@/features/admin/adminUi';
import { actionTone, useActionLabel, useLogRows, type LogRow } from '@/features/admin/panels/AuditLogsPanel';
import { RANGES, fold, inRange, parseDays } from '@/features/admin/panels/status';
import type { ModCtx } from './ctx';

export type ModLogKind = 'listings' | 'reports' | 'keywords';
const KINDS: ModLogKind[] = ['listings', 'reports', 'keywords'];

/** Nhóm của dòng nhật ký ở trang kiểm duyệt; null = không thuộc trang này. */
export function modKindOf(l: LogRow): ModLogKind | null {
  if (l.kind === 'listing') return 'listings';
  if (l.kind !== 'moderation') return null;
  // Duyệt/gỡ tin đã có trong nhật ký của listing-service: bỏ bản trùng bên moderation-service.
  if (l.targetType === 'LISTING') return null;
  return l.targetType === 'KEYWORD' ? 'keywords' : 'reports';
}

export function LogsPanel({ ctx }: { ctx: ModCtx }) {
  const { t } = useTranslation();
  const { admin } = ctx;
  const actionLabel = useActionLabel();
  const [kind, setKind] = useUrlParam('kind', 'ALL');
  const [daysParam, setDays] = useUrlParam('days', '');
  const days = parseDays(daysParam);
  const [query, setQuery] = useState('');
  const all = useLogRows(admin).map((l) => ({ ...l, mk: modKindOf(l) })).filter((l) => l.mk && (!days || inRange(l.createdAt, days)));
  const hit = all.filter((l) => fold(`${l.actor} ${actionLabel(l.code)} ${l.target} ${l.detail}`).includes(fold(query.trim())));
  const rows = hit.filter((l) => kind === 'ALL' || l.mk === kind);
  const { page, setPage, pageItems, totalPages } = usePagination(rows, 10, `${kind}|${days}|${query}`);
  const failed = (['listingLogs', 'moderationLogs'] as const).filter((k) => admin.errors[k]);

  return (
    <>
      <PageHeader
        description={t('moderator.logsDesc')}
        actions={(
          <label className="adm-pick">{t('adminUI.rangeLabel')}
            <select value={days || ''} onChange={(e) => setDays(e.target.value)}>
              <option value="">{t('moderator.allTime')}</option>
              {RANGES.map((n) => <option key={n} value={n}>{t('adminUI.lastDays', { count: n })}</option>)}
            </select>
          </label>
        )}
      />
      <Card flush>
        <Segmented label={t('moderator.logKind')} value={kind} onChange={setKind} options={[
          { value: 'ALL', label: t('adminUI.all'), count: hit.length },
          ...KINDS.map((k) => ({ value: k, label: t(`moderator.logKinds.${k}`), count: hit.filter((l) => l.mk === k).length })),
        ]} />
        <Toolbar><SearchInput value={query} onChange={setQuery} placeholder={t('moderator.logFind')} /></Toolbar>
        {failed.length ? <div className="adm-pad"><BlockError message={failed.map((k) => admin.errors[k]).join(' · ')} onRetry={() => void admin.reload([...failed])} /></div>
          : admin.isLoading('listingLogs', 'moderationLogs') && !all.length ? <TableSkeleton cols={5} />
          : !rows.length ? <EmptyState title={t('moderator.emptyTitle')} description={t('moderator.noMatch')} />
          : (
            <>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>{t('moderator.logTime')}</th>
                      <th>{t('moderator.logActor')}</th>
                      <th>{t('moderator.logAction')}</th>
                      <th>{t('moderator.logTarget')}</th>
                      <th>{t('moderator.reason')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((l) => (
                      <tr key={l.id}>
                        <td data-label={t('moderator.logTime')} className="adm-nowrap">{formatDate(l.createdAt, true)}</td>
                        <td data-label={t('moderator.logActor')}>{l.actor}</td>
                        <td data-label={t('moderator.logAction')}><Badge tone={actionTone(l.code)}>{actionLabel(l.code)}</Badge></td>
                        <td data-label={t('moderator.logTarget')}>{l.target || '—'}</td>
                        <td data-label={t('moderator.reason')}>{l.detail || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} totalPages={totalPages} total={rows.length} pageSize={10} onChange={setPage} />
            </>
          )}
      </Card>
    </>
  );
}
