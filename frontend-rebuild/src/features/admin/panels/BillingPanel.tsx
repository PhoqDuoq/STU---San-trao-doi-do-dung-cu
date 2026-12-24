import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, ExternalLink } from 'lucide-react';
import { money } from '@/shared/api';
import {
  Badge, BlockError, Btn, Card, EmptyState, PageHeader, Pagination, SearchInput, Segmented,
  TableSkeleton, Toolbar, formatDate, usePagination, useUrlParam,
} from '../adminUi';
import type { AdminDataApi } from '../useAdminData';
import type { AdminInvoiceRow } from './types';
import { RANGES, fold, inRange, invoiceDate, invoiceTone, nameLookup, parseDays, useInvoiceStatusLabel } from './status';

const STATUSES = ['PAID', 'PENDING', 'FAILED', 'EXPIRED', 'REFUNDED'];

function downloadCsv(rows: AdminInvoiceRow[], label: (s?: string) => string) {
  const head = ['invoiceCode', 'userId', 'listingId', 'package', 'amount', 'status', 'createdAt', 'paidAt'];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const body = rows.map((r) => [r.invoiceCode || r.id, r.userId, r.listingId, r.packageName, r.amount, label(r.status), r.createdAt, r.paidAt].map(esc).join(','));
  const blob = new Blob(['\uFEFF' + [head.join(','), ...body].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hoa-don-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function BillingPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const label = useInvoiceStatusLabel();
  const { invoices, packages, users } = admin.data;
  const [status, setStatus] = useUrlParam('status', 'ALL');
  const [daysParam, setDays] = useUrlParam('days');
  const [pkg, setPkg] = useUrlParam('pkg');
  const [query, setQuery] = useUrlParam('q');
  const days = parseDays(daysParam);
  const nameOf = useMemo(() => nameLookup(users), [users]);

  // Cùng quy tắc ngày với Tổng quan (invoiceDate) để số dòng khớp số trên ô.
  const hits = useMemo(() => {
    const q = fold(query.trim());
    return invoices.filter((inv) => (!days || inRange(invoiceDate(inv), days))
      && (!pkg || String(inv.packageId) === pkg)
      && (!q || fold(`${inv.invoiceCode} ${inv.id} ${inv.packageName} ${nameOf(inv.userId)}`).includes(q)));
  }, [invoices, days, pkg, query, nameOf]);
  const shown = status === 'ALL' ? hits : hits.filter((i) => (i.status || '').toUpperCase() === status);
  const pager = usePagination(shown, 12, `${status}|${days}|${pkg}|${query}`);
  const loading = admin.isLoading('invoices');
  const countOf = (s: string) => hits.filter((i) => (i.status || '').toUpperCase() === s).length;

  return (
    <>
      <PageHeader description={t('adminUI.invoicesSubtitle')} />
      <Card flush>
        <Segmented
          label={t('adminUI.status')}
          value={status}
          onChange={setStatus}
          options={(['ALL', ...STATUSES] as string[]).map((s) => ({ value: s, label: s === 'ALL' ? t('adminUI.all') : label(s), count: s === 'ALL' ? hits.length : countOf(s) }))}
        />
        <Toolbar>
          <SearchInput value={query} onChange={setQuery} placeholder={t('adminUI.searchInvoices')} />
          <select className="adm-select" value={days || ''} onChange={(e) => setDays(e.target.value)} aria-label={t('adminUI.rangeLabel')}>
            <option value="">{t('adminUI.anyTime')}</option>
            {RANGES.map((n) => <option key={n} value={n}>{t('adminUI.lastDays', { count: n })}</option>)}
          </select>
          <select className="adm-select" value={pkg} onChange={(e) => setPkg(e.target.value)} aria-label={t('adminUI.colPackage')}>
            <option value="">{t('adminUI.packageAll')}</option>
            {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <Btn icon={<Download size={15} aria-hidden="true" />} onClick={() => downloadCsv(shown, label)} disabled={!shown.length}>CSV</Btn>
        </Toolbar>

        {admin.errors.invoices && <BlockError message={admin.errors.invoices} onRetry={() => void admin.reload(['invoices'])} />}

        {loading && !invoices.length ? <TableSkeleton cols={7} /> : shown.length === 0 ? (
          <EmptyState title={invoices.length ? t('adminUI.noData') : t('adminUI.noInvoicesYet')} />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.colInvoice')}</th>
                    <th>{t('adminUI.colBuyer')}</th>
                    <th>{t('adminUI.colPackage')}</th>
                    <th className="num">{t('adminUI.colAmount')}</th>
                    <th>{t('adminUI.status')}</th>
                    <th>{t('adminUI.createdAt')}</th>
                    <th>{t('adminUI.paidAt')}</th>
                    <th>{t('adminUI.listingCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((inv) => (
                    <tr key={inv.id}>
                      <td data-label={t('adminUI.colInvoice')}><strong>{inv.invoiceCode || `#${inv.id}`}</strong></td>
                      <td data-label={t('adminUI.colBuyer')}>{nameOf(inv.userId)}</td>
                      <td data-label={t('adminUI.colPackage')}>{inv.packageName || '—'}</td>
                      <td data-label={t('adminUI.colAmount')} className="num adm-strong">{money(Number(inv.amount || 0))}</td>
                      <td data-label={t('adminUI.status')}><Badge tone={invoiceTone(inv.status)}>{label(inv.status)}</Badge></td>
                      <td data-label={t('adminUI.createdAt')} className="adm-nowrap">{formatDate(inv.createdAt, true)}</td>
                      <td data-label={t('adminUI.paidAt')} className="adm-nowrap">{formatDate(inv.paidAt, true)}</td>
                      <td data-label={t('adminUI.listingCol')}>
                        {inv.listingId ? (
                          <Link className="adm-link" to={`/listings/${inv.listingId}`} target="_blank" rel="noreferrer">
                            #{inv.listingId} <ExternalLink size={13} aria-hidden="true" />
                          </Link>
                        ) : '—'}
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
    </>
  );
}
