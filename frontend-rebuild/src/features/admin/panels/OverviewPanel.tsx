import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, FileText, Flag } from 'lucide-react';
import { money } from '@/shared/api';
import { categoryImage } from '@/features/marketplace/components';
import { translateCategoryName } from '@/shared/i18n';
import { Avatar, BlockError, PageHeader, formatDate, useUrlParam } from '../adminUi';
import { BarChart, CountUp, Meters, Tile, useEnter } from '../charts';
import { INVOICE_LIMIT, type AdminDataApi, type ResourceKey } from '../useAdminData';
import { RANGES, invoiceDate, inRange, isPaid, nameLookup, parseRange, roleOf, startOfRange } from './status';
import { LOG_SOURCES, useActionLabel, useLogRows } from './AuditLogsPanel';

const count = (n: number) => new Intl.NumberFormat('vi-VN').format(n);

export function OverviewPanel({ admin, userName }: { admin: AdminDataApi; userName: string }) {
  const { t } = useTranslation();
  const [rangeParam, setRange] = useUrlParam('days', '14');
  const days = parseRange(rangeParam);
  const { users, invoices, listingStats, reportStats, staff } = admin.data;
  const err = admin.errors;
  const retry =
    (...keys: ResourceKey[]) =>
    () =>
      void admin.reload(keys);
  const actionLabel = useActionLabel();
  const logs = useLogRows(admin);

  // Thống kê theo kỳ lấy lại khi đổi khoảng ngày (lần đầu đã tải cùng mọi thứ khác với đúng khoảng trên URL).
  const firstRun = useRef(true);
  useEffect(() => {
    const first = firstRun.current;
    firstRun.current = false;
    if (first && (!listingStats || listingStats.days === days)) return;
    void admin.reload(['listingStats', 'reportStats'], days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const students = useMemo(() => users.filter(u => roleOf(u.roles) === 'STUDENT'), [users]);
  const activeStudents = students.filter(u => (u.accountStatus || '').toUpperCase() === 'ACTIVE').length;

  const money0 = useMemo(() => {
    const inPeriod = invoices.filter(i => inRange(invoiceDate(i), days));
    const paid = inPeriod.filter(isPaid);
    const start = startOfRange(days);
    const series = Array.from({ length: days }, (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      return { date, value: 0, n: 0 };
    });
    paid.forEach(inv => {
      const d = new Date(invoiceDate(inv)!);
      d.setHours(0, 0, 0, 0);
      const slot = series[Math.round((d.getTime() - start.getTime()) / 86_400_000)];
      if (slot) {
        slot.value += Number(inv.amount || 0);
        slot.n += 1;
      }
    });
    const revenue = paid.reduce((s, i) => s + Number(i.amount || 0), 0);
    // Danh sách tải về dừng ở INVOICE_LIMIT; nếu hoá đơn cũ nhất vẫn trong kỳ thì số liệu có thể thiếu.
    const oldest = invoices[invoices.length - 1];
    const truncated = invoices.length >= INVOICE_LIMIT && inRange(oldest?.createdAt, days);
    return {
      total: inPeriod.length,
      paid: paid.length,
      revenue,
      avg: paid.length ? Math.round(revenue / paid.length) : 0,
      series,
      truncated,
    };
  }, [invoices, days]);

  const settled = (...keys: ResourceKey[]) =>
    keys.every(k => !admin.isLoading(k) && (k !== 'listingStats' || err.listingStats || listingStats?.days === days));
  const { token, animating } = useEnter(settled('users', 'invoices', 'listingStats'), days);
  // Chưa tải xong lần đầu thì hiện khung chờ, không hiện số 0.
  const ready = (k: 'users' | 'invoices') =>
    (admin.lastSynced !== null && !admin.isLoading(k)) || admin.data[k].length > 0;

  const statsTotal = listingStats ? Object.values(listingStats.byStatus).reduce((a, b) => a + b, 0) : 0;
  const invoiceLink = `?tab=billing&status=PAID&days=${days}`;
  const nameOf = nameLookup(users.length ? users : staff);

  const tile = (key: ResourceKey | null, ok: boolean, node: ReactNode, label: string) => {
    if (key && err[key])
      return (
        <div className="adm-tile is-error" key={label}>
          <span className="adm-tile-label">{label}</span>
          <BlockError message={err[key]} onRetry={retry(key)} />
        </div>
      );
    if (!ok)
      return (
        <div className="adm-tile" key={label} aria-busy="true">
          <span className="adm-tile-label">{label}</span>
          <span className="adm-skeleton" style={{ height: 28, width: '60%', marginTop: 10 }} />
        </div>
      );
    return node;
  };

  const roots = (listingStats?.byCategory || []).filter(c => c.active);
  const most = Math.max(roots[0]?.count ?? 0, 1);
  const meter = (c: (typeof roots)[number]) => ({
    id: c.categoryId,
    name: translateCategoryName(c.name, t),
    img: categoryImage(c.name),
    pct: (c.count / most) * 100,
    label: t('adminUI.listingCount', { count: c.count }),
  });

  const moderators = useMemo(() => {
    if (!listingStats || !reportStats) return [];
    const m = new Map<number, number>();
    listingStats.byModerator.forEach(x => m.set(x.moderatorId, (m.get(x.moderatorId) || 0) + x.reviewed));
    reportStats.byModerator.forEach(x => m.set(x.moderatorId, (m.get(x.moderatorId) || 0) + x.resolved));
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [listingStats, reportStats]);

  const people = (rows: Array<[number, string]>) => (
    <ul className="adm-list">
      {rows.map(([id, sub], i) => (
        <li key={id}>
          <div>
            <Avatar name={nameOf(id)} size={32} />
            <div className="grow">
              <strong>{nameOf(id)}</strong>
              <small>{sub}</small>
            </div>
            <b className="adm-rank" aria-label={t('adminUI.rank', { n: i + 1 })}>
              {i + 1}
            </b>
          </div>
        </li>
      ))}
    </ul>
  );
  const box = (title: string, link: ReactNode, body: ReactNode) => (
    <section className="adm-card adm-box">
      <div className="adm-box-head">
        <h2>{title}</h2>
        {link}
      </div>
      {body}
    </section>
  );
  const linkTo = (to: string, label: string) => <Link to={to}>{label}</Link>;
  const empty = <p className="adm-muted">{t('adminUI.noneYet')}</p>;
  const statsBlock = (body: () => ReactNode, keys: ResourceKey[] = ['listingStats']) => {
    const failed = keys.find(k => err[k]);
    if (failed) return <BlockError message={err[failed]} onRetry={retry(...keys)} />;
    if (keys.some(k => !admin.data[k as 'listingStats']))
      return <span className="adm-skeleton" style={{ height: 120 }} />;
    return body();
  };

  const pendingReports = reportStats
    ? (reportStats.byStatus.PENDING || 0) + (reportStats.byStatus.INVESTIGATING || 0)
    : 0;
  const logFailed = (Object.values(LOG_SOURCES) as ResourceKey[]).filter(k => err[k]);

  return (
    <div className={animating ? 'adm-in' : undefined}>
      <PageHeader
        description={t('adminUI.overviewHello', { name: userName })}
        actions={
          <label className="adm-pick">
            {t('adminUI.rangeLabel')}
            <select value={days} onChange={e => setRange(e.target.value)}>
              {RANGES.map(n => (
                <option key={n} value={n}>
                  {t('adminUI.lastDays', { count: n })}
                </option>
              ))}
            </select>
          </label>
        }
      />
      <div className="adm-grid">
        <div className="adm-tiles">
          {tile(
            'users',
            ready('users'),
            <Tile
              key="u"
              label={t('adminUI.tileActiveUsers')}
              to="?tab=users&status=ACTIVE"
              value={<CountUp value={activeStudents} format={count} token={token} />}
              of={count(students.length)}
              sub={t('adminUI.tileOfAccounts')}
            />,
            t('adminUI.tileActiveUsers'),
          )}
          {tile(
            'listingStats',
            !!listingStats,
            <Tile
              key="l"
              label={t('adminUI.tilePublished')}
              to="?tab=listings&status=PUBLISHED"
              value={<CountUp value={listingStats?.byStatus.PUBLISHED || 0} format={count} token={token} />}
              of={count(statsTotal)}
              sub={t('adminUI.tileOfListings')}
            />,
            t('adminUI.tilePublished'),
          )}
          {tile(
            'invoices',
            ready('invoices'),
            <Tile
              key="i"
              label={t('adminUI.tilePaid')}
              to={invoiceLink}
              value={<CountUp value={money0.paid} format={count} token={token} />}
              of={count(money0.total)}
              sub={t('adminUI.inLastDays', { count: days })}
            />,
            t('adminUI.tilePaid'),
          )}
          {tile(
            'invoices',
            ready('invoices'),
            <Tile
              key="r"
              label={t('adminUI.kpiRevenue')}
              to={invoiceLink}
              value={<CountUp value={money0.revenue} format={money} token={token} />}
              spark={money0.series.map(x => x.value)}
            />,
            t('adminUI.kpiRevenue'),
          )}
          {tile(
            'invoices',
            ready('invoices'),
            <Tile
              key="p"
              label={t('adminUI.tilePurchases')}
              to="?tab=packages"
              value={<CountUp value={money0.paid} format={count} token={token} />}
              spark={money0.series.map(x => x.n)}
            />,
            t('adminUI.tilePurchases'),
          )}
          {tile(
            'invoices',
            ready('invoices'),
            <Tile
              key="a"
              label={t('adminUI.tileAverage')}
              to={invoiceLink}
              value={<CountUp value={money0.avg} format={money} token={token} />}
              spark={money0.series.map(x => (x.n ? x.value / x.n : 0))}
            />,
            t('adminUI.tileAverage'),
          )}
          {money0.truncated && <p className="adm-note">{t('adminUI.invoiceLimitNote', { count: INVOICE_LIMIT })}</p>}
        </div>

        <section className="adm-card adm-box">
          <div className="adm-box-head">
            <h2>{t('adminUI.revenueChartTitle')}</h2>
            {!err.invoices && <strong>{money(money0.revenue)}</strong>}
          </div>
          {err.invoices ? (
            <BlockError message={err.invoices} onRetry={retry('invoices')} />
          ) : !ready('invoices') ? (
            <span className="adm-skeleton" style={{ height: 200 }} />
          ) : (
            <BarChart
              label={t('adminUI.revenueChartAria', { days, total: money(money0.revenue) })}
              points={money0.series}
              format={money}
              axis={v => (v ? `${v / 1000}k` : '0')}
            />
          )}
        </section>

        {box(
          t('adminUI.fewestCategories'),
          linkTo('?tab=categories', t('adminUI.viewCategories')),
          statsBlock(() => (roots.length ? <Meters tone="bad" rows={roots.slice(-3).reverse().map(meter)} /> : empty)),
        )}
        {box(
          t('adminUI.mostCategories'),
          null,
          statsBlock(() => (roots.length ? <Meters tone="good" rows={roots.slice(0, 3).map(meter)} /> : empty)),
        )}
        {box(
          t('adminUI.topSellers'),
          linkTo('?tab=users', t('adminUI.viewUsers')),
          statsBlock(() => {
            const top = (listingStats?.bySeller || []).slice(0, 4);
            return top.length
              ? people(top.map(s => [s.sellerId, t('adminUI.listingCount', { count: s.count })]))
              : empty;
          }),
        )}
        {box(
          t('adminUI.topModerators'),
          linkTo('?tab=staff', t('adminUI.viewStaff')),
          statsBlock(
            () =>
              moderators.length
                ? people(moderators.map(([id, n]) => [id, t('adminUI.doneCount', { count: n, days })]))
                : empty,
            ['listingStats', 'reportStats'],
          ),
        )}
        {box(
          t('adminUI.queueTitle'),
          <Link to="/moderator">{t('adminUI.openModerator')}</Link>,
          statsBlock(
            () => (
              <ul className="adm-list">
                <li>
                  <Link to="/moderator">
                    <i className="adm-ico t0">
                      <FileText size={18} aria-hidden="true" />
                    </i>
                    <strong className="grow">{t('adminUI.queueListings')}</strong>
                    <b>{count(listingStats?.byStatus.PENDING_REVIEW || 0)}</b>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </li>
                <li>
                  <Link to="/moderator">
                    <i className="adm-ico t3">
                      <Flag size={18} aria-hidden="true" />
                    </i>
                    <strong className="grow">{t('adminUI.queueReports')}</strong>
                    <b>{count(pendingReports)}</b>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              </ul>
            ),
            ['listingStats', 'reportStats'],
          ),
        )}
        {box(
          t('adminUI.recentActivity'),
          linkTo('?tab=audit-logs', t('adminUI.viewLogs')),
          logFailed.length ? (
            <BlockError message={logFailed.map(k => err[k]).join(' · ')} onRetry={retry(...logFailed)} />
          ) : logs.length ? (
            <ul className="adm-list">
              {logs.slice(0, 4).map(l => (
                <li key={l.id}>
                  <div>
                    <Avatar name={l.actor} size={32} />
                    <div className="grow">
                      <strong>{l.actor}</strong> · {actionLabel(l.code)}
                      {l.target && `: ${l.target}`}
                      <small>{formatDate(l.createdAt, true)}</small>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : admin.isLoading(...(Object.values(LOG_SOURCES) as ResourceKey[])) ? (
            <span className="adm-skeleton" style={{ height: 120 }} />
          ) : (
            empty
          ),
        )}
      </div>
    </div>
  );
}
