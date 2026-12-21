import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, FileText, FolderTree, Package, ShieldCheck, TrendingUp, UserX, Users } from 'lucide-react';
import { money } from '@/shared/api';
import { Badge, Btn, Card, EmptyState, PageHeader, TableSkeleton, compactNumber, formatDate } from '../adminUi';
import type { AdminDataApi } from '../useAdminData';
import type { AdminSectionKey } from './types';
import { invoiceTone, useInvoiceStatusLabel } from './status';

const DAYS = 14;

export function OverviewPanel({ admin, onNavigate, userName }: {
  admin: AdminDataApi;
  onNavigate: (s: AdminSectionKey) => void;
  userName: string;
}) {
  const { t } = useTranslation();
  const statusLabel = useInvoiceStatusLabel();
  const { users, invoices, packages, categories, totalListings } = admin.data;
  const loadingInvoices = admin.isLoading('invoices');

  const stats = useMemo(() => {
    const isRole = (u: { roles?: string[] }, r: string) => (u.roles || []).some((x) => x.replace('ROLE_', '') === r);
    const paid = invoices.filter((i) => (i.status || '').toUpperCase() === 'PAID');
    const revenue = paid.reduce((s, i) => s + Number(i.amount || 0), 0);
    return {
      activeUsers: users.filter((u) => (u.accountStatus || '').toUpperCase() === 'ACTIVE').length,
      lockedUsers: users.filter((u) => (u.accountStatus || '').toUpperCase() !== 'ACTIVE').length,
      verified: users.filter((u) => (u.verificationStatus || '').toUpperCase() === 'VERIFIED').length,
      moderators: users.filter((u) => isRole(u, 'MODERATOR')).length,
      paidCount: paid.length,
      revenue,
      avg: paid.length ? revenue / paid.length : 0,
      activePackages: packages.filter((p) => p.isActive !== false).length,
      activeCategories: categories.filter((c) => c.isActive).length,
    };
  }, [users, invoices, packages, categories]);

  // Revenue per day for the last DAYS days (paid invoices only).
  const series = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const buckets = Array.from({ length: DAYS }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (DAYS - 1 - i));
      return { date: d, value: 0 };
    });
    for (const inv of invoices) {
      if ((inv.status || '').toUpperCase() !== 'PAID') continue;
      const raw = inv.paidAt || inv.createdAt;
      if (!raw) continue;
      const d = new Date(raw);
      d.setHours(0, 0, 0, 0);
      const idx = Math.round((d.getTime() - buckets[0].date.getTime()) / 86_400_000);
      if (idx >= 0 && idx < DAYS) buckets[idx].value += Number(inv.amount || 0);
    }
    return buckets;
  }, [invoices]);
  const periodTotal = series.reduce((s, b) => s + b.value, 0);
  const max = Math.max(...series.map((b) => b.value), 1);

  const breakdown = useMemo(() => {
    const order = ['PAID', 'PENDING', 'FAILED', 'EXPIRED', 'REFUNDED'];
    const counts = new Map<string, number>();
    invoices.forEach((i) => {
      const s = (i.status || 'UNKNOWN').toUpperCase();
      counts.set(s, (counts.get(s) || 0) + 1);
    });
    return order.filter((s) => counts.has(s)).map((s) => ({ status: s, count: counts.get(s)! }));
  }, [invoices]);

  const hour = new Date().getHours();
  const greeting = hour < 11 ? t('adminUI.greetMorning') : hour < 18 ? t('adminUI.greetAfternoon') : t('adminUI.greetEvening');

  const kpis = [
    { key: 'users' as const, label: t('adminUI.kpiUsers'), value: compactNumber(users.length), meta: t('adminUI.kpiActiveUsers', { count: stats.activeUsers }), icon: Users, tone: 'blue' },
    { key: 'billing' as const, label: t('adminUI.kpiRevenue'), value: money(stats.revenue), meta: t('adminUI.kpiPaidInvoices', { count: stats.paidCount }), icon: TrendingUp, tone: 'green' },
    { key: 'categories' as const, label: t('adminUI.kpiListings'), value: compactNumber(totalListings), meta: t('adminUI.kpiCategories', { count: stats.activeCategories }), icon: FolderTree, tone: 'violet' },
    { key: 'billing' as const, label: t('adminUI.kpiPackages'), value: compactNumber(stats.activePackages), meta: t('adminUI.kpiTotalPackages', { count: packages.length }), icon: Package, tone: 'amber' },
  ];

  return (
    <>
      <PageHeader title={`${greeting}, ${userName.split(' ').slice(-1)[0]}`} description={t('adminUI.overviewSubtitle')} />

      <section className="adm-kpi-grid">
        {kpis.map(({ key, label, value, meta, icon: Icon, tone }) => (
          <button key={label} type="button" className="adm-kpi" onClick={() => onNavigate(key)}>
            <div className="adm-kpi-top">
              <span>{label}</span>
              <span className={`adm-kpi-icon ${tone}`}><Icon size={18} aria-hidden="true" /></span>
            </div>
            {admin.isLoading('users', 'invoices', 'packages', 'listings') && !users.length && !invoices.length
              ? <span className="adm-skeleton" style={{ height: 30, width: '60%' }} />
              : <strong className="adm-kpi-value">{value}</strong>}
            <span className="adm-kpi-meta">{meta}</span>
          </button>
        ))}
      </section>

      <div className="adm-grid-2-1">
        <Card
          title={t('adminUI.revenueChartTitle')}
          description={t('adminUI.revenueChartDesc', { days: DAYS })}
          actions={<div className="adm-chart-total"><small>{t('adminUI.periodTotal')}</small><strong>{money(periodTotal)}</strong></div>}
        >
          {loadingInvoices && !invoices.length ? (
            <span className="adm-skeleton" style={{ height: 200, width: '100%' }} />
          ) : (
            <>
              <div className="adm-bars" role="img" aria-label={t('adminUI.revenueChartAria', { total: money(periodTotal), days: DAYS })}>
                <div className="adm-bars-grid" aria-hidden="true"><span /><span /><span /></div>
                {series.map((b, i) => {
                  const label = b.date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
                  return (
                    <div className="adm-bar-col" key={i} tabIndex={0} aria-label={`${label}: ${money(b.value)}`}>
                      <div className="adm-bar-track">
                        <div className={`adm-bar ${b.value === 0 ? 'zero' : ''}`} style={{ height: `${Math.max((b.value / max) * 100, b.value ? 3 : 0)}%` }} />
                      </div>
                      <span className="adm-bar-tip" role="tooltip"><small>{label}</small>{money(b.value)}</span>
                      <small className={`adm-bar-label ${(DAYS - 1 - i) % 2 ? 'adm-hide-sm' : ''}`}>{label}</small>
                    </div>
                  );
                })}
              </div>
              <table className="sr-only">
                <caption>{t('adminUI.revenueChartTitle')}</caption>
                <tbody>{series.map((b, i) => <tr key={i}><th>{b.date.toLocaleDateString('vi-VN')}</th><td>{money(b.value)}</td></tr>)}</tbody>
              </table>
            </>
          )}
        </Card>

        <Card title={t('adminUI.invoiceStatusTitle')} description={t('adminUI.invoiceStatusDesc', { count: invoices.length })}>
          {invoices.length === 0 ? (
            loadingInvoices ? <TableSkeleton rows={4} cols={2} /> : <EmptyState title={t('adminUI.noInvoicesYet')} />
          ) : (
            <>
              <div className="adm-stack-bar" aria-hidden="true">
                {breakdown.map((b) => <span key={b.status} className={`tone-${invoiceTone(b.status)}`} style={{ flexGrow: b.count }} />)}
              </div>
              <ul className="adm-legend">
                {breakdown.map((b) => (
                  <li key={b.status}>
                    <Badge tone={invoiceTone(b.status)}>{statusLabel(b.status)}</Badge>
                    <strong>{b.count}</strong>
                    <small>{Math.round((b.count / invoices.length) * 100)}%</small>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="adm-mini-stats">
            <div><ShieldCheck size={16} aria-hidden="true" /><span>{t('adminUI.verifiedStudents')}</span><strong>{stats.verified}</strong></div>
            <div><Users size={16} aria-hidden="true" /><span>{t('adminUI.moderatorCount')}</span><strong>{stats.moderators}</strong></div>
            <div><UserX size={16} aria-hidden="true" /><span>{t('adminUI.lockedAccounts')}</span><strong>{stats.lockedUsers}</strong></div>
          </div>
        </Card>
      </div>

      <Card
        title={t('adminUI.recentInvoicesTitle')}
        actions={<Btn variant="ghost" size="sm" onClick={() => onNavigate('billing')} icon={<ArrowRight size={15} aria-hidden="true" />}>{t('adminUI.viewAll')}</Btn>}
        flush
      >
        {loadingInvoices && !invoices.length ? <TableSkeleton rows={5} cols={6} /> : invoices.length === 0 ? (
          <EmptyState title={t('adminUI.noInvoicesYet')} description={t('adminUI.noInvoicesDesc')} />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>{t('adminUI.colInvoice')}</th>
                  <th>{t('adminUI.colUser')}</th>
                  <th>{t('adminUI.colPackage')}</th>
                  <th className="num">{t('adminUI.colAmount')}</th>
                  <th>{t('adminUI.status')}</th>
                  <th>{t('adminUI.createdAt')}</th>
                </tr>
              </thead>
              <tbody>
                {invoices.slice(0, 6).map((inv) => (
                  <tr key={inv.id}>
                    <td><span className="adm-cell-icon"><FileText size={15} aria-hidden="true" /><span className="adm-mono">{inv.invoiceCode || `#${inv.id}`}</span></span></td>
                    <td className="adm-muted">#{inv.userId ?? '—'}</td>
                    <td>{inv.packageName || '—'}</td>
                    <td className="num adm-strong">{money(Number(inv.amount || 0))}</td>
                    <td><Badge tone={invoiceTone(inv.status)}>{statusLabel(inv.status)}</Badge></td>
                    <td className="adm-muted">{formatDate(inv.createdAt, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
