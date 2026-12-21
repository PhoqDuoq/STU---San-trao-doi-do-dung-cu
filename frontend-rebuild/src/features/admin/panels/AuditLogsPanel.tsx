import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge, Card, EmptyState, PageHeader, Pagination, SearchInput, Segmented, TableSkeleton, Toolbar,
  formatDate, usePagination, type Tone,
} from '../adminUi';
import type { AdminDataApi } from '../useAdminData';

type Source = 'MODERATION' | 'ACCOUNT';

interface Row {
  id: string;
  action: string;
  actor: string;
  target: string;
  detail: string;
  createdAt?: string;
}

function actionTone(action: string): Tone {
  const a = action.toUpperCase();
  if (/(REJECT|LOCK|BAN|DELETE|REMOVE|PENAL|HIDE)/.test(a) && !a.includes('UNLOCK')) return 'danger';
  if (/(APPROVE|UNLOCK|RESTORE|VERIFY|CREATE)/.test(a)) return 'success';
  if (/(WARN|FLAG|REPORT)/.test(a)) return 'warning';
  return 'info';
}

const humanize = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export function AuditLogsPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const { moderationLogs, accountLogs, users } = admin.data;
  const [source, setSource] = useState<Source>('MODERATION');
  const [query, setQuery] = useState('');

  const nameOf = useMemo(() => {
    const m = new Map(users.map((u) => [u.id, u.fullName || u.email]));
    return (id?: number) => (id ? m.get(id) || `#${id}` : '—');
  }, [users]);

  const rows: Row[] = useMemo(() => (source === 'MODERATION'
    ? moderationLogs.map((l) => ({
        id: `m${l.id}`,
        action: l.actionType || '—',
        actor: nameOf(l.moderatorId),
        target: l.targetType ? `${humanize(l.targetType)} #${l.targetId ?? '—'}` : '—',
        detail: l.reason || '—',
        createdAt: l.createdAt,
      }))
    : accountLogs.map((l) => ({
        id: `a${l.id}`,
        action: l.actionType || '—',
        actor: l.actorEmail || nameOf(l.actorId),
        target: l.targetEmail || nameOf(l.targetUserId),
        detail: l.details || '—',
        createdAt: l.createdAt,
      }))
  ).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')), [source, moderationLogs, accountLogs, nameOf]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => [r.action, r.actor, r.target, r.detail].some((v) => v.toLowerCase().includes(q)));
  }, [rows, query]);
  const pager = usePagination(filtered, 15);
  const key = source === 'MODERATION' ? 'moderationLogs' : 'accountLogs';
  const loading = admin.isLoading(key);

  return (
    <>
      <PageHeader title={t('adminUI.auditTitle')} description={t('adminUI.auditSubtitle')} />
      <Card flush>
        <Toolbar>
          <Segmented
            label={t('adminUI.logSource')}
            value={source}
            onChange={setSource}
            options={[
              { value: 'MODERATION', label: t('adminUI.logModeration'), count: moderationLogs.length },
              { value: 'ACCOUNT', label: t('adminUI.logAccount'), count: accountLogs.length },
            ]}
          />
          <div className="adm-toolbar-right">
            <SearchInput value={query} onChange={setQuery} />
          </div>
        </Toolbar>

        {admin.errors[key] && <div className="adm-inline-error" role="alert">{admin.errors[key]}</div>}

        {loading && !rows.length ? <TableSkeleton cols={5} /> : filtered.length === 0 ? (
          <EmptyState title={t('adminUI.noLogs')} />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.colTime')}</th>
                    <th>{t('adminUI.colAction')}</th>
                    <th>{t('adminUI.colActor')}</th>
                    <th>{t('adminUI.colTarget')}</th>
                    <th>{t('adminUI.colNote')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((r) => (
                    <tr key={r.id}>
                      <td className="adm-muted adm-nowrap">{formatDate(r.createdAt, true)}</td>
                      <td><Badge tone={actionTone(r.action)}>{humanize(r.action)}</Badge></td>
                      <td>{r.actor}</td>
                      <td className="adm-muted">{r.target}</td>
                      <td className="adm-detail-cell" title={r.detail}>{r.detail}</td>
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
