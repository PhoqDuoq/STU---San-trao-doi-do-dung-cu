import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal } from 'lucide-react';
import { translateCategoryName } from '@/shared/i18n';
import { categoryImage } from '@/features/marketplace/components';
import { Avatar, BlockError, Btn, PageHeader, formatDate, useUrlParam } from '@/features/admin/adminUi';
import { BarChart, CountUp, Meters, Tile, useEnter } from '@/features/admin/charts';
import { RANGES, parseRange, startOfRange } from '@/features/admin/panels/status';
import { useActionLabel, useLogRows } from '@/features/admin/panels/AuditLogsPanel';
import type { ListingStats } from '@/features/admin/panels/types';
import type { ResourceKey } from '@/features/admin/useAdminData';
import { LATE_HOURS, isLate, waited } from '../modUtils';
import type { BlockId, ModPrefs } from '../moderatorPrefs';
import type { ModCtx } from './ctx';
import { modKindOf } from './LogsPanel';
import { caseTitle, toCases } from './ReportsPanel';

const count = (n: number) => new Intl.NumberFormat('vi-VN').format(n);
/** Danh mục ít hơn chừng này tin đã xét thì tỉ lệ chưa có nghĩa, không xếp hạng. */
export const MIN_REVIEWED = 5;

/** Chuỗi ngày theo giờ máy (không đổi sang UTC): `YYYY-MM-DD` của server khớp đúng ô ngày. */
export function dailySeries(days: number, rows: Array<{ date: string; value: number }>) {
  const start = startOfRange(days);
  const series = Array.from({ length: days }, (_, i) => ({
    date: new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
    value: 0,
  }));
  rows.forEach(r => {
    const [y, m, d] = r.date.slice(0, 10).split('-').map(Number);
    const slot = series[Math.round((new Date(y, m - 1, d).getTime() - start.getTime()) / 86_400_000)];
    if (slot) slot.value += r.value;
  });
  return series;
}

/** Xếp danh mục theo tỉ lệ duyệt (good) hoặc từ chối (bad), bỏ danh mục chưa đủ tin. */
export function rankCategories(rows: ListingStats['approvalByCategory'], tone: 'good' | 'bad') {
  return rows
    .map(c => ({ ...c, total: c.approved + c.rejected }))
    .filter(c => c.total >= MIN_REVIEWED)
    .map(c => ({ ...c, pct: Math.round(((tone === 'good' ? c.approved : c.rejected) / c.total) * 100) }))
    .sort((a, b) => b.pct - a.pct || b.total - a.total)
    .slice(0, 3);
}

export function Overview({
  ctx,
  userName,
  prefs,
  onTune,
}: {
  ctx: ModCtx;
  userName: string;
  prefs: ModPrefs;
  onTune: () => void;
}) {
  const { t } = useTranslation();
  const { admin, queues } = ctx;
  const [rangeParam, setRange] = useUrlParam('days', '14');
  const days = parseRange(rangeParam);
  const { listingStats, reportStats } = admin.data;
  const err = admin.errors;
  const retry =
    (...keys: ResourceKey[]) =>
    () =>
      void admin.reload(keys, days);
  const actionLabel = useActionLabel();
  const logs = useLogRows(admin).filter(l => modKindOf(l));

  const firstRun = useRef(true);
  useEffect(() => {
    const first = firstRun.current;
    firstRun.current = false;
    if (first && (!listingStats || listingStats.days === days)) return;
    void admin.reload(['listingStats', 'reportStats'], days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const { pending, reports, openDeals, closedDeals } = queues.data;
  // shortcut: "quá hạn" và "chờ lâu nhất" chỉ xét các việc đã tải (QUEUE_SIZE tin, REPORT_LIMIT báo cáo); hàng chờ dài hơn cần API đếm theo thời gian.
  const open = useMemo(() => {
    const cases = toCases(reports?.items || [], openDeals?.items || [], closedDeals?.items || []).filter(
      c => c.status === 'PENDING' || c.status === 'INVESTIGATING',
    );
    return [
      ...(pending?.items || []).map(l => ({
        to: `?tab=listings&id=${l.id}`,
        name: l.title,
        at: l.createdAt,
        kind: 'listings' as const,
      })),
      ...cases.map(c => ({
        to: `?tab=reports&filter=${c.status}&id=${c.key}`,
        name: caseTitle(c, queues.listings, admin.data.users, t),
        at: c.at,
        kind: 'reports' as const,
      })),
    ].sort((a, b) => a.at.localeCompare(b.at));
  }, [pending, reports, openDeals, closedDeals, queues.listings, admin.data.users, t]);
  const late = open.filter(o => isLate(o.at));
  const lateOf = (kind: 'listings' | 'reports') => late.filter(o => o.kind === kind).length;

  const pendingTotal = pending?.total ?? listingStats?.byStatus?.PENDING_REVIEW;
  const reportTotal = reportStats?.byStatus
    ? (reportStats.byStatus.PENDING || 0) + (reportStats.byStatus.INVESTIGATING || 0) + (openDeals?.total ?? 0)
    : undefined;
  const waiting = (pendingTotal ?? 0) + (reportTotal ?? 0);

  const listingSeries = useMemo(
    () =>
      dailySeries(
        days,
        (listingStats?.daily || []).map(d => ({ date: d.date, value: d.approved + d.rejected })),
      ),
    [listingStats, days],
  );
  const reportSeries = useMemo(
    () =>
      dailySeries(
        days,
        (reportStats?.daily || []).map(d => ({ date: d.date, value: d.resolved })),
      ),
    [reportStats, days],
  );
  const handledSeries = listingSeries.map((x, i) => ({ date: x.date, value: x.value + (reportSeries[i]?.value || 0) }));
  const sum = (s: Array<{ value: number }>) => s.reduce((a, b) => a + b.value, 0);

  const statsReady = (k: 'listingStats' | 'reportStats') => admin.data[k]?.days === days;
  const { token, animating } = useEnter(statsReady('listingStats') && statsReady('reportStats') && !!pending, days);

  const tile = (keys: ResourceKey[], ok: boolean, label: string, node: () => ReactNode) => {
    const failed = keys.find(k => err[k]);
    if (failed)
      return (
        <div className="adm-tile is-error" key={label}>
          <span className="adm-tile-label">{label}</span>
          <BlockError message={err[failed]} onRetry={retry(...keys)} />
        </div>
      );
    if (!ok)
      return (
        <div className="adm-tile" key={label} aria-busy="true">
          <span className="adm-tile-label">{label}</span>
          <span className="adm-skeleton" style={{ height: 28, width: '60%', marginTop: 10 }} />
        </div>
      );
    return node();
  };
  const queueTile = (label: string, value: number | undefined, kind: 'listings' | 'reports', error?: string) => {
    if (error)
      return (
        <div className="adm-tile is-error" key={label}>
          <span className="adm-tile-label">{label}</span>
          <BlockError message={error} onRetry={() => void queues.reload()} />
        </div>
      );
    if (value === undefined)
      return (
        <div className="adm-tile" key={label} aria-busy="true">
          <span className="adm-tile-label">{label}</span>
          <span className="adm-skeleton" style={{ height: 28, width: '60%', marginTop: 10 }} />
        </div>
      );
    const n = lateOf(kind);
    return (
      <Tile
        key={label}
        label={label}
        to={`?tab=${kind}`}
        value={<CountUp value={value} format={count} token={token} />}
        sub={
          n ? (
            <span className="adm-late">{t('moderator.lateCount', { count: n, hours: LATE_HOURS })}</span>
          ) : (
            t('moderator.allOnTime')
          )
        }
      />
    );
  };
  const box = (title: string, link: ReactNode, body: ReactNode, key: string) => (
    <section className="adm-card adm-box" key={key}>
      <div className="adm-box-head">
        <h2>{title}</h2>
        {link}
      </div>
      {body}
    </section>
  );
  const empty = <p className="adm-muted">{t('adminUI.noneYet')}</p>;
  const stats = (body: () => ReactNode, keys: ResourceKey[] = ['listingStats']) => {
    const failed = keys.find(k => err[k]);
    if (failed) return <BlockError message={err[failed]} onRetry={retry(...keys)} />;
    if (keys.some(k => !admin.data[k as 'listingStats']))
      return <span className="adm-skeleton" style={{ height: 120 }} />;
    return body();
  };
  const meters = (tone: 'good' | 'bad') =>
    stats(() => {
      const rows = rankCategories(listingStats?.approvalByCategory || [], tone);
      return rows.length ? (
        <>
          <Meters
            tone={tone}
            rows={rows.map(c => ({
              id: c.categoryId,
              name: translateCategoryName(c.name, t),
              img: categoryImage(c.name),
              pct: c.pct,
              label: t(tone === 'good' ? 'moderator.pctApproved' : 'moderator.pctRejected', { pct: c.pct }),
            }))}
          />
          <p className="adm-note">{t('moderator.minReviewed', { count: MIN_REVIEWED, days })}</p>
        </>
      ) : (
        <p className="adm-muted">{t('moderator.notEnoughReviewed', { count: MIN_REVIEWED })}</p>
      );
    });

  const queueError = queues.errors.reports || queues.errors.openDeals;
  const blocks: Record<BlockId, () => ReactNode> = {
    tiles: () => (
      <div className="adm-tiles" key="tiles">
        {queueTile(t('moderator.tilePending'), pendingTotal, 'listings', queues.errors.pending)}
        {queueTile(t('moderator.tileReports'), reportTotal, 'reports', queueError || err.reportStats)}
        {!pending || !reports ? (
          <div className="adm-tile" key="late" aria-busy="true">
            <span className="adm-tile-label">{t('moderator.tileLate', { hours: LATE_HOURS })}</span>
            <span className="adm-skeleton" style={{ height: 28, width: '60%', marginTop: 10 }} />
          </div>
        ) : (
          <Tile
            key="late"
            label={t('moderator.tileLate', { hours: LATE_HOURS })}
            to={late[0]?.to || '?tab=reports'}
            value={<CountUp value={late.length} format={count} token={token} />}
            of={count(open.length)}
            sub={
              late[0] ? (
                <span className="adm-late">{t('moderator.oldestWait', { time: waited(t, late[0].at) })}</span>
              ) : (
                t('moderator.noneLate')
              )
            }
          />
        )}
        {tile(
          ['listingStats', 'reportStats'],
          statsReady('listingStats') && statsReady('reportStats'),
          t('moderator.tileHandled'),
          () => (
            <Tile
              key="h"
              label={t('moderator.tileHandled')}
              to={`?tab=logs&days=${days}`}
              value={<CountUp value={sum(handledSeries)} format={count} token={token} />}
              spark={handledSeries.map(x => x.value)}
            />
          ),
        )}
        {tile(['listingStats'], statsReady('listingStats'), t('moderator.tileReviewed'), () => (
          <Tile
            key="l"
            label={t('moderator.tileReviewed')}
            to={`?tab=logs&kind=listings&days=${days}`}
            value={<CountUp value={sum(listingSeries)} format={count} token={token} />}
            spark={listingSeries.map(x => x.value)}
          />
        ))}
        {tile(['reportStats'], statsReady('reportStats'), t('moderator.tileReportsDone'), () => (
          <Tile
            key="r"
            label={t('moderator.tileReportsDone')}
            to={`?tab=logs&kind=reports&days=${days}`}
            value={<CountUp value={sum(reportSeries)} format={count} token={token} />}
            spark={reportSeries.map(x => x.value)}
          />
        ))}
      </div>
    ),
    chart: () =>
      box(
        t('moderator.chartTitle'),
        <strong>{t('moderator.jobs', { count: sum(handledSeries) })}</strong>,
        stats(
          () => (
            <BarChart
              label={t('moderator.chartAria', { days, total: sum(handledSeries) })}
              points={handledSeries}
              format={v => t('moderator.jobs', { count: v })}
              axis={String}
            />
          ),
          ['listingStats', 'reportStats'],
        ),
        'chart',
      ),
    weak: () => box(t('moderator.weakTitle'), null, meters('bad'), 'weak'),
    strong: () => box(t('moderator.strongTitle'), null, meters('good'), 'strong'),
    waiting: () =>
      box(
        t('moderator.waitingTitle'),
        null,
        !pending && !reports ? (
          <span className="adm-skeleton" style={{ height: 120 }} />
        ) : open.length ? (
          <ul className="adm-list">
            {open.slice(0, 5).map(o => (
              <li key={o.to}>
                <Link to={o.to}>
                  <div className="grow">
                    <strong>{o.name}</strong>
                    <small>{t(`moderator.nav.${o.kind}`)}</small>
                  </div>
                  <span className={isLate(o.at) ? 'adm-late' : 'adm-muted'}>{waited(t, o.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="adm-muted">{t('moderator.emptyDone')}</p>
        ),
        'waiting',
      ),
    recent: () =>
      box(
        t('moderator.recentTitle'),
        <Link to="?tab=logs">{t('moderator.viewLogs')}</Link>,
        err.listingLogs || err.moderationLogs ? (
          <BlockError
            message={err.listingLogs || err.moderationLogs}
            onRetry={retry('listingLogs', 'moderationLogs')}
          />
        ) : logs.length ? (
          <ul className="adm-list">
            {logs.slice(0, 5).map(l => (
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
        ) : admin.isLoading('listingLogs', 'moderationLogs') ? (
          <span className="adm-skeleton" style={{ height: 120 }} />
        ) : (
          empty
        ),
        'recent',
      ),
  };
  const shown = prefs.blocks.filter(b => b.on);

  return (
    <div className={animating ? 'adm-in' : undefined}>
      <PageHeader
        description={`${t('moderator.hello', { name: userName })} ${waiting ? t('moderator.stillWaiting', { count: waiting }) : t('moderator.nothingWaiting')}`}
        actions={
          <>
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
            <Btn icon={<SlidersHorizontal size={16} aria-hidden="true" />} onClick={onTune}>
              {t('moderator.tune')}
            </Btn>
          </>
        }
      />
      {shown.length ? (
        <div className="adm-grid">{shown.map(b => blocks[b.id]())}</div>
      ) : (
        <div className="adm-card adm-pad">
          <p>
            <strong>{t('moderator.allHidden')}</strong>
          </p>
          <p className="adm-muted">{t('moderator.allHiddenHint')}</p>
          <Btn onClick={onTune}>{t('moderator.tune')}</Btn>
        </div>
      )}
    </div>
  );
}
