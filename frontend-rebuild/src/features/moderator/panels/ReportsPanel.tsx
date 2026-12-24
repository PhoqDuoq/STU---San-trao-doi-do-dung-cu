// Xử lý báo cáo vi phạm và giao dịch tranh chấp, gộp chung thành danh sách vụ việc (Case).
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { ListingCache } from '../useQueues';
import { errorText, money } from '@/shared/api';
import { Btn, ConfirmDialog, Field, PageHeader, useToast, useUrlParam, type Tone } from '@/features/admin/adminUi';
import {
  cancelDeal,
  claimReport,
  dismissReport,
  getPenalties,
  logAction,
  resolveReport,
  settleDispute,
} from '../moderatorApi';
import { coverOf, dayTime, isLate, waited } from '../modUtils';
import type { Deal, Penalty, ReportItem, ReportStatus, ResolutionAction } from '../types';
import type { ModCtx } from './ctx';
import { Checks, Decide, DetailTitle, Facts, Person, Photo } from './parts';
import { SplitView, type SplitItem } from './SplitView';

const TABS: ReportStatus[] = ['PENDING', 'INVESTIGATING', 'RESOLVED', 'DISMISSED'];
const OPEN: ReportStatus[] = ['PENDING', 'INVESTIGATING'];
export type DealAction = 'SETTLE' | 'CANCEL';
type Measure = ResolutionAction | DealAction;

/** Một mục trong hàng chờ: báo cáo hoặc giao dịch bị tranh chấp. Khoá gồm loại + id vì id hai bảng có thể trùng. */
export type Case =
  | { kind: 'report'; key: string; status: ReportStatus; at: string; report: ReportItem }
  | { kind: 'deal'; key: string; status: ReportStatus; at: string; deal: Deal };

/** Giao dịch không có bước nhận: tranh chấp đang mở nằm ở Đang xử lý, đã kết thúc nằm ở Đã giải quyết. */
export function toCases(reports: ReportItem[], openDeals: Deal[], closedDeals: Deal[]): Case[] {
  const dealCase = (deal: Deal, status: ReportStatus): Case => ({
    kind: 'deal',
    key: `deal-${deal.id}`,
    status,
    deal,
    at:
      (status === 'INVESTIGATING' ? deal.timeline?.find(x => x.status === 'DISPUTED')?.createdAt : deal.updatedAt) ||
      deal.updatedAt ||
      deal.createdAt,
  });
  return [
    ...reports.map((report): Case => ({
      kind: 'report',
      key: `report-${report.id}`,
      status: report.status,
      at: (OPEN.includes(report.status) ? report.createdAt : report.resolvedAt) || report.createdAt,
      report,
    })),
    ...openDeals.map(d => dealCase(d, 'INVESTIGATING')),
    ...closedDeals.map(d => dealCase(d, 'RESOLVED')),
  ];
}

/** Biện pháp được phép theo đối tượng bị báo cáo. */
export function measuresFor(c: Case): Measure[] {
  if (c.kind === 'deal') return ['SETTLE', 'CANCEL'];
  switch (c.report.targetType) {
    case 'LISTING':
      return ['WARNING_SENT', 'CONTENT_REMOVED'];
    case 'USER':
      return ['WARNING_SENT', 'USER_TEMPORARILY_BANNED', 'USER_PERMANENTLY_BANNED'];
    default:
      return ['NO_ACTION'];
  }
}

/** Tên hiển thị của một mục (tin, người, mã giao dịch) cho danh sách ngắn ở Tổng quan và ô tìm nhanh. */
export function caseTitle(
  c: Case,
  listings: ListingCache,
  users: Array<{ id: number; fullName?: string }>,
  t: TFunction,
) {
  if (c.kind === 'deal') return listings[c.deal.listingId]?.title || c.deal.transactionCode;
  const r = c.report;
  if (r.targetType === 'LISTING' && listings[r.targetId]?.title) return listings[r.targetId]!.title;
  if (r.targetType === 'USER') {
    const u = users.find(x => x.id === r.targetId);
    if (u?.fullName) return u.fullName;
  }
  return `${t(`moderator.targets.${r.targetType}`)} #${r.targetId}`;
}

const note = (raw: string | null | undefined, prefix: string) =>
  raw?.startsWith(prefix) ? raw.slice(prefix.length) : raw || '';

export function ReportsPanel({ ctx }: { ctx: ModCtx }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { queues, admin } = ctx;
  const [tabParam, setTab] = useUrlParam('filter', 'PENDING');
  const tab = (TABS as string[]).includes(tabParam) ? (tabParam as ReportStatus) : 'PENDING';
  const [id, setId] = useUrlParam('id', '');
  const { reports, openDeals, closedDeals } = queues.data;
  const users = admin.data.users;
  const userOf = (uid?: number | null) => users.find(u => u.id === uid);
  const nameOf = (uid?: number | null) => userOf(uid)?.fullName || (uid ? `#${uid}` : '—');

  const cases = useMemo(
    () => toCases(reports?.items || [], openDeals?.items || [], closedDeals?.items || []),
    [reports, openDeals, closedDeals],
  );
  useEffect(() => {
    queues.loadListings(
      cases.flatMap(c =>
        c.kind === 'deal' ? [c.deal.listingId] : c.report.targetType === 'LISTING' ? [c.report.targetId] : [],
      ),
    );
  }, [cases, queues.loadListings]);
  const listing = (lid: number) => queues.listings[lid];

  /** Tên, ảnh, người bị báo cáo của mục; null khi đối tượng đã bị xoá. */
  const target = (c: Case) => {
    if (c.kind === 'deal') {
      const l = listing(c.deal.listingId);
      return {
        name: l?.title || c.deal.transactionCode,
        img: coverOf(l),
        gone: l === null,
        accused: c.deal.sellerId,
        type: t('moderator.targets.TRANSACTION'),
      };
    }
    const r = c.report;
    const type = t(`moderator.targets.${r.targetType}`);
    if (r.targetType === 'LISTING') {
      const l = listing(r.targetId);
      return {
        name: l === null ? t('moderator.gone') : l?.title || `${type} #${r.targetId}`,
        img: coverOf(l),
        gone: l === null,
        accused: l?.sellerId,
        type,
      };
    }
    if (r.targetType === 'USER') {
      const u = userOf(r.targetId);
      return {
        name: u?.fullName || (users.length ? t('moderator.gone') : `#${r.targetId}`),
        img: null,
        gone: !!users.length && !u,
        accused: r.targetId,
        type,
      };
    }
    return { name: `${type} #${r.targetId}`, img: null, gone: false, accused: undefined, type };
  };
  const reasonLabel = (code: string) => t(`moderator.reasons.${code}`, { defaultValue: code });

  const rows = cases
    .filter(c => c.status === tab)
    .sort((a, b) => (OPEN.includes(tab) ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at)));
  const items: SplitItem[] = rows.map(c => {
    const x = target(c);
    const who = c.kind === 'deal' ? nameOf(c.deal.buyerId) : nameOf(c.report.reporterId);
    return {
      key: c.key,
      name: x.name,
      img: x.img,
      who,
      sub: `${x.type}${c.kind === 'deal' ? ` ${c.deal.transactionCode}` : ''} · ${c.kind === 'deal' ? t('moderator.dispute') : reasonLabel(c.report.reason)}`,
      text: `${x.name} ${who} ${c.kind === 'deal' ? c.deal.transactionCode : c.report.id}`,
      late: OPEN.includes(c.status) && isLate(c.at) ? t('moderator.overdueFor', { time: waited(t, c.at) }) : undefined,
    };
  });
  const byStatus = admin.data.reportStats?.byStatus;
  const count = (s: ReportStatus) =>
    (byStatus?.[s] ?? cases.filter(c => c.kind === 'report' && c.status === s).length) +
    (s === 'INVESTIGATING' ? (openDeals?.total ?? 0) : s === 'RESOLVED' ? (closedDeals?.total ?? 0) : 0);
  const loadError = queues.errors.reports || queues.errors.openDeals || queues.errors.closedDeals;

  const current = rows.find(c => c.key === id);
  const accused = current ? target(current).accused : undefined;
  const [penalties, setPenalties] = useState<Record<number, Penalty[] | 'error'>>({});
  useEffect(() => {
    if (!accused || accused in penalties) return;
    getPenalties(accused).then(
      p => setPenalties(m => ({ ...m, [accused]: p })),
      () => setPenalties(m => ({ ...m, [accused]: 'error' })),
    );
  }, [accused, penalties]);

  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<{ c: Case; mode: 'resolve' | 'dismiss' } | null>(null);
  const [measure, setMeasure] = useState<Measure>('WARNING_SENT');
  const [days, setDays] = useState('7');
  const openResolve = (c: Case) => {
    setMeasure(measuresFor(c)[0]);
    setDays('7');
    setDialog({ c, mode: 'resolve' });
  };

  const run = async (work: () => Promise<unknown>, ok: string, reload: Parameters<typeof queues.reload>[0]) => {
    setBusy(true);
    try {
      await work();
      toast('success', ok);
      setDialog(null);
      await queues.reload(reload);
      ctx.afterChange(['reportStats', 'moderationLogs']);
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const claim = (r: ReportItem) => run(() => claimReport(r.id), t('moderator.claimed'), ['reports']);
  const confirm = (reason: string) => {
    if (!dialog) return;
    const { c, mode } = dialog;
    if (c.kind === 'deal') {
      const settle = measure === 'SETTLE';
      void run(
        async () => {
          await (settle ? settleDispute(c.deal.id, reason) : cancelDeal(c.deal.id, reason));
          // Giao dịch đã đổi; chỉ còn ghi nhật ký kiểm duyệt. Lỗi ở bước này phải báo riêng, không được coi như chưa xử lý.
          await logAction(settle ? 'SETTLE_DISPUTE' : 'CANCEL_DISPUTE', 'TRANSACTION', c.deal.id, reason).catch(err => {
            toast('error', t('moderator.logFailed', { error: errorText(err) }));
          });
        },
        settle ? t('moderator.settled') : t('moderator.dealCancelled'),
        ['openDeals', 'closedDeals'],
      );
      return;
    }
    if (mode === 'dismiss') {
      void run(() => dismissReport(c.report.id, reason), t('moderator.dismissed'), ['reports']);
      return;
    }
    const n = Number(days);
    if (measure === 'USER_TEMPORARILY_BANNED' && !(Number.isInteger(n) && n >= 1 && n <= 90)) {
      toast('error', t('moderator.daysInvalid'));
      return;
    }
    void run(
      () =>
        resolveReport(
          c.report.id,
          measure as ResolutionAction,
          reason,
          measure === 'USER_TEMPORARILY_BANNED' ? n : undefined,
        ),
      measure === 'WARNING_SENT' ? t('moderator.warned') : t('moderator.resolved'),
      ['reports'],
    );
  };

  const statusTone = (s: ReportStatus): Tone =>
    s === 'PENDING' ? 'warning' : s === 'INVESTIGATING' ? 'info' : s === 'RESOLVED' ? 'success' : 'neutral';

  const detail = (key: string) => {
    const c = rows.find(x => x.key === key);
    if (!c) return null;
    const x = target(c);
    const pen = x.accused ? penalties[x.accused] : undefined;
    const penaltyRow: [boolean, string] =
      pen === 'error'
        ? [false, t('moderator.checkPenaltyError')]
        : !pen
          ? [true, t('moderator.checkPenaltyLoading')]
          : [
              !pen.length,
              pen.length
                ? t('moderator.checkPenalties', { count: pen.length, reason: pen[0].reason || '' })
                : t('moderator.checkNoPenalty'),
            ];
    const accusedBlock = x.accused ? (
      <div>
        <h3>{c.kind === 'deal' ? t('moderator.seller') : t('moderator.accused')}</h3>
        <Person name={nameOf(x.accused)} sub={userOf(x.accused)?.studentCode || undefined} />
        <div style={{ marginTop: 10 }}>
          <Checks rows={[penaltyRow]} />
        </div>
      </div>
    ) : null;

    if (c.kind === 'deal') {
      const d = c.deal;
      const disputed = d.timeline?.find(e => e.status === 'DISPUTED');
      const end = d.timeline?.filter(e => e.status === 'COMPLETED' || e.status === 'CANCELLED').pop();
      return (
        <>
          <DetailTitle
            title={x.name}
            sub={`${x.type} ${d.transactionCode} · ${t('moderator.disputedAt', { time: dayTime(disputed?.createdAt || d.updatedAt) })}`}
            status={t(`moderator.caseStatus.${c.status}`)}
            tone={statusTone(c.status)}
          />
          {x.gone && <p className="adm-inline-error">{t('moderator.goneNote')}</p>}
          <div className="adm-dtop">
            <Photo src={x.img} name={x.name} />
            <Facts
              rows={[
                [t('moderator.agreedPrice'), money(d.agreedPrice)],
                [t('moderator.meetAt'), d.meetingLocation || '—'],
                [t('moderator.buyer'), nameOf(d.buyerId)],
                [t('moderator.openedBy'), nameOf(disputed?.actorId)],
              ]}
            />
          </div>
          <div>
            <h3>{t('moderator.disputeContent')}</h3>
            <p className="adm-text">{note(disputed?.note, 'Dispute: ') || '—'}</p>
          </div>
          <div>
            <h3>{t('moderator.timeline')}</h3>
            <ol className="adm-time">
              {(d.timeline || []).map(e => (
                <li key={e.id}>
                  {t(`moderator.dealStatus.${e.status}`, { defaultValue: e.status })} · {nameOf(e.actorId)}
                  <small>{dayTime(e.createdAt)}</small>
                </li>
              ))}
            </ol>
          </div>
          {accusedBlock}
          {d.status === 'DISPUTED' ? (
            <Decide>
              <Btn variant="primary" disabled={busy} onClick={() => openResolve(c)}>
                {t('moderator.chooseMeasure')}
              </Btn>
            </Decide>
          ) : (
            <div className="adm-result">
              <strong>
                {d.status === 'COMPLETED' ? t('moderator.measures.SETTLE') : t('moderator.measures.CANCEL')}
              </strong>
              {end && (
                <>
                  {' '}
                  · {t('moderator.by', { name: nameOf(end.actorId) })} · {dayTime(end.createdAt)}
                </>
              )}
              {end?.note && (
                <>
                  <br />
                  {t('moderator.reasonIs', { reason: note(note(end.note, 'Settled: '), 'Cancelled: ') })}
                </>
              )}
            </div>
          )}
        </>
      );
    }

    const r = c.report;
    return (
      <>
        <DetailTitle
          title={x.name}
          sub={`${x.type} · ${t('moderator.reportedAt', { time: dayTime(r.createdAt) })}`}
          status={t(`moderator.caseStatus.${r.status}`)}
          tone={statusTone(r.status)}
        />
        {x.gone && <p className="adm-inline-error">{t('moderator.goneNote')}</p>}
        {x.img ? (
          <div className="adm-dtop">
            <Photo src={x.img} name={x.name} />
            <Facts
              rows={[
                [t('moderator.reason'), reasonLabel(r.reason)],
                [t('moderator.reporter'), nameOf(r.reporterId)],
              ]}
            />
          </div>
        ) : (
          <Facts
            rows={[
              [t('moderator.reason'), reasonLabel(r.reason)],
              [t('moderator.reporter'), nameOf(r.reporterId)],
            ]}
          />
        )}
        <div>
          <h3>{t('moderator.reportContent')}</h3>
          <p className="adm-text">{r.details || '—'}</p>
        </div>
        {r.evidenceImageUrl && (
          <div>
            <h3>{t('moderator.evidence')}</h3>
            <Photo src={r.evidenceImageUrl} name={t('moderator.evidence')} />
          </div>
        )}
        {accusedBlock}
        {r.status === 'PENDING' ? (
          <Decide>
            <Btn variant="primary" disabled={busy} onClick={() => void claim(r)}>
              {t('moderator.claim')}
            </Btn>
          </Decide>
        ) : r.status === 'INVESTIGATING' ? (
          <>
            {r.assignedModeratorId && r.assignedModeratorId !== ctx.userId && (
              <p className="adm-muted">{t('moderator.handledBy', { name: nameOf(r.assignedModeratorId) })}</p>
            )}
            <Decide>
              <Btn disabled={busy} onClick={() => setDialog({ c, mode: 'dismiss' })}>
                {t('moderator.dismiss')}
              </Btn>
              <Btn variant="primary" disabled={busy} onClick={() => openResolve(c)}>
                {t('moderator.chooseMeasure')}
              </Btn>
            </Decide>
          </>
        ) : (
          <div className="adm-result">
            <strong>{t(`moderator.caseStatus.${r.status}`)}</strong>
            {r.assignedModeratorId && <> · {t('moderator.by', { name: nameOf(r.assignedModeratorId) })}</>}
            {r.resolvedAt && <> · {dayTime(r.resolvedAt)}</>}
            {r.resolutionAction && r.status === 'RESOLVED' && (
              <>
                <br />
                {t('moderator.measureIs', { measure: t(`moderator.measures.${r.resolutionAction}`) })}
              </>
            )}
            {r.resolutionNotes && (
              <>
                <br />
                {t('moderator.reasonIs', { reason: r.resolutionNotes })}
              </>
            )}
          </div>
        )}
      </>
    );
  };

  const dc = dialog?.c;
  const dismissing = dialog?.mode === 'dismiss';
  return (
    <>
      <PageHeader description={t('moderator.reportsDesc')} />
      <SplitView
        tabs={TABS.map(s => ({ key: s, label: t(`moderator.caseTab.${s}`), count: reports ? count(s) : undefined }))}
        tab={tab}
        onTab={k => {
          setTab(k);
          setId('');
        }}
        items={items}
        selected={id}
        onSelect={setId}
        searchLabel={t('moderator.findReport')}
        error={loadError}
        onRetry={() => void queues.reload(['reports', 'openDeals', 'closedDeals'])}
        loading={!reports || !openDeals || !closedDeals}
        emptyDone={OPEN.includes(tab)}
        renderDetail={detail}
      />
      <ConfirmDialog
        open={!!dialog}
        title={dismissing ? t('moderator.dismissTitle') : t('moderator.chooseMeasure')}
        message={dismissing ? t('moderator.dismissMessage') : dc ? target(dc).name : ''}
        confirmLabel={dismissing ? t('moderator.dismiss') : t('moderator.confirm')}
        tone={dismissing ? 'primary' : 'danger'}
        requireReason
        reasonLabel={dismissing ? t('moderator.reason') : t('moderator.reasonToUser')}
        suggestions={
          dismissing
            ? [
                t('moderator.dismissReasons.none'),
                t('moderator.dismissReasons.thin'),
                t('moderator.dismissReasons.dup'),
              ]
            : undefined
        }
        extra={
          !dismissing && dc ? (
            <>
              <fieldset className="adm-opts">
                <legend className="sr-only">{t('moderator.chooseMeasure')}</legend>
                {measuresFor(dc).map(m => (
                  <label key={m}>
                    <input
                      type="radio"
                      name="measure"
                      value={m}
                      checked={measure === m}
                      onChange={() => setMeasure(m)}
                    />
                    <span>
                      <strong>{t(`moderator.measures.${m}`)}</strong>
                      <small>{t(`moderator.measureHelp.${m}`)}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              {measure === 'USER_TEMPORARILY_BANNED' && (
                <Field label={t('moderator.banDays')} hint={t('moderator.banDaysHint')}>
                  <input type="number" min={1} max={90} required value={days} onChange={e => setDays(e.target.value)} />
                </Field>
              )}
            </>
          ) : undefined
        }
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={confirm}
      />
    </>
  );
}
