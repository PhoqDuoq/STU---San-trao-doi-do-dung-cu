import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge, BlockError, Card, EmptyState, PageHeader, Pagination, SearchInput, Segmented, TableSkeleton, Toolbar,
  formatDate, usePagination, useUrlParam, type Tone,
} from '../adminUi';
import type { AdminDataApi, ResourceKey } from '../useAdminData';
import { fold, nameLookup } from './status';

export type LogKind = 'account' | 'moderation' | 'listing';
export const LOG_SOURCES: Record<LogKind, ResourceKey> = { account: 'accountLogs', moderation: 'moderationLogs', listing: 'listingLogs' };

export interface LogRow {
  id: string;
  kind: LogKind;
  code: string;
  actor: string;
  target: string;
  detail: string;
  /** Loại đối tượng của nhật ký kiểm duyệt (REPORT, KEYWORD, USER, TRANSACTION…). */
  targetType?: string;
  createdAt?: string;
}

/** Mã hành động của listing-service suy từ chuyển trạng thái. */
const listingCode = (from?: string, to?: string) => (from === 'PENDING_REVIEW' ? (to === 'PUBLISHED' ? 'APPROVE_LISTING' : 'REJECT_LISTING') : 'TAKEDOWN_LISTING');

export function actionTone(code: string): Tone {
  if (/(UNLOCK|APPROVE|CREATE|ADD_)/.test(code)) return 'success';
  if (/(LOCK|BAN|REJECT|TAKEDOWN|DELETE|DEACTIVATE)/.test(code)) return 'danger';
  if (/(WARN|DISMISS)/.test(code)) return 'warning';
  return 'info';
}

/** Gộp nhật ký tài khoản (identity), kiểm duyệt (moderation) và duyệt tin (listing), mới nhất trước. */
export function useLogRows(admin: AdminDataApi): LogRow[] {
  const { t } = useTranslation();
  const { accountLogs, moderationLogs, listingLogs, users } = admin.data;
  return useMemo(() => {
    const nameOf = nameLookup(users);
    const target = (type?: string, id?: number) => {
      const kind = (type || '').toUpperCase();
      if (kind === 'USER') return nameOf(id);
      return `${t(`adminUI.logTargets.${kind}`, { defaultValue: t('adminUI.logTargets.OTHER') })} #${id ?? '—'}`;
    };
    const rows: LogRow[] = [
      ...accountLogs.map((l) => ({
        id: `a${l.id}`, kind: 'account' as const, code: l.actionType || '',
        actor: l.actorId ? nameOf(l.actorId) : l.actorEmail || '—',
        target: l.targetUserId ? nameOf(l.targetUserId) : l.targetEmail || '',
        detail: l.details || '', createdAt: l.createdAt,
      })),
      ...moderationLogs.map((l) => {
        // moderation-service ghi kèm mã biện pháp/tên từ khoá trong `reason`: tách ra để không hiện mã lên giao diện.
        const resolved = l.actionType === 'RESOLVE_REPORT' ? /^Action: (\w+), notes: ([\s\S]*)$/.exec(l.reason || '') : null;
        const keyword = /^(?:Added|Updated|Deleted) keyword: (.*)$/.exec(l.reason || '');
        return {
          id: `m${l.id}`, kind: 'moderation' as const,
          code: resolved ? `RESOLVE_${resolved[1]}` : l.actionType || '',
          actor: nameOf(l.moderatorId),
          target: keyword ? keyword[1] : target(l.targetType, l.targetId),
          targetType: (l.targetType || '').toUpperCase(),
          detail: resolved ? (resolved[2] === 'null' ? '' : resolved[2]) : keyword ? '' : l.reason || '',
          createdAt: l.createdAt,
        };
      }),
      ...listingLogs.map((l) => ({
        id: `l${l.id}`, kind: 'listing' as const, code: listingCode(l.fromStatus, l.toStatus),
        actor: nameOf(l.actorId), target: l.listingTitle || `#${l.listingId}`, detail: l.reason || '', createdAt: l.createdAt,
      })),
    ];
    return rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [accountLogs, moderationLogs, listingLogs, users, t]);
}

export function useActionLabel() {
  const { t } = useTranslation();
  return (code: string) => t(`adminUI.logActions.${code}`, { defaultValue: t('adminUI.logActions.OTHER') });
}

export function AuditLogsPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const actionLabel = useActionLabel();
  const rows = useLogRows(admin);
  const [kind, setKind] = useUrlParam('kind', 'ALL');
  const [query, setQuery] = useUrlParam('q');

  const hits = useMemo(() => {
    const q = fold(query.trim());
    return q ? rows.filter((r) => fold(`${actionLabel(r.code)} ${r.actor} ${r.target} ${r.detail}`).includes(q)) : rows;
  }, [rows, query, actionLabel]);
  const shown = kind === 'ALL' ? hits : hits.filter((r) => r.kind === kind);
  const pager = usePagination(shown, 15, `${kind}|${query}`);
  const kinds = Object.keys(LOG_SOURCES) as LogKind[];
  const failed = kinds.filter((k) => admin.errors[LOG_SOURCES[k]]);
  const loading = admin.isLoading('accountLogs', 'moderationLogs', 'listingLogs');

  return (
    <>
      <PageHeader description={t('adminUI.auditSubtitle')} />
      <Card flush>
        <Segmented
          label={t('adminUI.logSource')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'ALL', label: t('adminUI.all'), count: hits.length },
            ...kinds.map((k) => ({ value: k, label: t(`adminUI.logKinds.${k}`), count: hits.filter((r) => r.kind === k).length })),
          ]}
        />
        <Toolbar><SearchInput value={query} onChange={setQuery} placeholder={t('adminUI.searchLogs')} /></Toolbar>

        {failed.map((k) => (
          <BlockError key={k} message={`${t(`adminUI.logKinds.${k}`)}: ${admin.errors[LOG_SOURCES[k]]}`} onRetry={() => void admin.reload([LOG_SOURCES[k]])} />
        ))}

        {loading && !rows.length ? <TableSkeleton cols={6} /> : shown.length === 0 ? (
          <EmptyState title={rows.length ? t('adminUI.noData') : t('adminUI.noLogs')} />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.colTime')}</th>
                    <th>{t('adminUI.colActor')}</th>
                    <th>{t('adminUI.logKind')}</th>
                    <th>{t('adminUI.colAction')}</th>
                    <th>{t('adminUI.colTarget')}</th>
                    <th>{t('adminUI.colReason')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((r) => (
                    <tr key={r.id}>
                      <td data-label={t('adminUI.colTime')} className="adm-muted adm-nowrap">{formatDate(r.createdAt, true)}</td>
                      <td data-label={t('adminUI.colActor')}>{r.actor}</td>
                      <td data-label={t('adminUI.logKind')}><Badge tone="neutral" dot={false}>{t(`adminUI.logKinds.${r.kind}`)}</Badge></td>
                      <td data-label={t('adminUI.colAction')}><Badge tone={actionTone(r.code)}>{actionLabel(r.code)}</Badge></td>
                      <td data-label={t('adminUI.colTarget')}>{r.target || '—'}</td>
                      <td data-label={t('adminUI.colReason')} className="adm-detail-cell" title={r.detail}>{r.detail || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={pager.page} totalPages={pager.totalPages} total={pager.total} pageSize={pager.pageSize} onChange={pager.setPage} />
          </>
        )}
      </Card>
    </>
  );
}
