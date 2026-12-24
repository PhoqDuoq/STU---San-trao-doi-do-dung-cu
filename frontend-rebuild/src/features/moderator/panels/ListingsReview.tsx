import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Trans, useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { errorText, money } from '@/shared/api';
import { translateCategoryName } from '@/shared/i18n';
import { Btn, ConfirmDialog, PageHeader, useToast, useUrlParam } from '@/features/admin/adminUi';
import { nameLookup } from '@/features/admin/panels/status';
import type { PriceCheck } from '@/features/listings/Pages';
import { getListings, getPenalties, getPriceCheck, moderateListing } from '../moderatorApi';
import { conditionLabel, coverOf, dayTime, highlight, isLate, waited } from '../modUtils';
import type { ModListing, Penalty, Slice } from '../types';
import type { ModCtx } from './ctx';
import { Checks, Decide, DetailTitle, Person, Photo } from './parts';
import { SplitView, type SplitItem } from './SplitView';

type Tab = 'PENDING' | 'PRICE' | 'PUBLISHED' | 'REJECTED';
const TABS: Tab[] = ['PENDING', 'PRICE', 'PUBLISHED', 'REJECTED'];
type Done = 'PUBLISHED' | 'REJECTED';

/** Từ khoá đang bật có trong đoạn văn (không phân biệt hoa thường), như bộ dò của moderation-service. */
export const scanWords = (text: string, words: string[]) =>
  words.filter(w => text.toLowerCase().includes(w.toLowerCase()));

export function ListingsReview({ ctx }: { ctx: ModCtx }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { queues, admin } = ctx;
  const [tabParam, setTab] = useUrlParam('filter', 'PENDING');
  const tab: Tab = (TABS as string[]).includes(tabParam) ? (tabParam as Tab) : 'PENDING';
  const [id, setId] = useUrlParam('id', '');
  const pending = queues.data.pending;

  // Tin đã duyệt/từ chối chỉ tải khi mở tab đó.
  const [done, setDone] = useState<Partial<Record<Done, Slice<ModListing>>>>({});
  const [doneError, setDoneError] = useState<Partial<Record<Done, string>>>({});
  const loadDone = useCallback((s: Done) => {
    setDoneError(e => ({ ...e, [s]: undefined }));
    getListings(s).then(
      r => setDone(d => ({ ...d, [s]: r })),
      err => setDoneError(e => ({ ...e, [s]: errorText(err) })),
    );
  }, []);
  useEffect(() => {
    if ((tab === 'PUBLISHED' || tab === 'REJECTED') && !done[tab]) loadDone(tab);
  }, [tab, done, loadDone]);

  // shortcut: so giá từng tin đang tải (tối đa QUEUE_SIZE yêu cầu); hàng chờ dài hơn thì cần API so giá theo lô.
  const [prices, setPrices] = useState<Record<number, PriceCheck | 'error'>>({});
  useEffect(() => {
    pending?.items
      .filter(l => !(l.id in prices))
      .forEach(l => {
        getPriceCheck(l.id).then(
          p => setPrices(m => ({ ...m, [l.id]: p })),
          () => setPrices(m => ({ ...m, [l.id]: 'error' })),
        );
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);
  const priceHigh = (l: ModListing) => {
    const p = prices[l.id];
    return !!p && p !== 'error' && p.available && p.verdict === 'HIGH';
  };

  const words = useMemo(() => (ctx.keywords || []).filter(k => k.isActive).map(k => k.keyword), [ctx.keywords]);
  const nameOf = nameLookup(admin.data.users);
  const userOf = (uid: number) => admin.data.users.find(u => u.id === uid);

  const rows: ModListing[] =
    tab === 'PENDING'
      ? pending?.items || []
      : tab === 'PRICE'
        ? (pending?.items || []).filter(priceHigh)
        : done[tab]?.items || [];
  const items: SplitItem[] = rows.map(l => ({
    key: String(l.id),
    name: l.title,
    img: coverOf(l),
    who: nameOf(l.sellerId),
    sub: `${money(l.price)} · ${nameOf(l.sellerId)}`,
    text: `${l.title} ${l.id} ${nameOf(l.sellerId)}`,
    late:
      (tab === 'PENDING' || tab === 'PRICE') && isLate(l.createdAt)
        ? t('moderator.overdueFor', { time: waited(t, l.createdAt) })
        : undefined,
  }));
  const byStatus = admin.data.listingStats?.byStatus;
  const tabs = [
    { key: 'PENDING', label: t('moderator.tabPending'), count: pending?.total },
    {
      key: 'PRICE',
      label: t('moderator.tabPrice'),
      count: pending ? pending.items.filter(priceHigh).length : undefined,
    },
    { key: 'PUBLISHED', label: t('moderator.tabApproved'), count: done.PUBLISHED?.total ?? byStatus?.PUBLISHED },
    { key: 'REJECTED', label: t('moderator.tabRejected'), count: done.REJECTED?.total ?? byStatus?.REJECTED },
  ];

  const [penalties, setPenalties] = useState<Record<number, Penalty[] | 'error'>>({});
  const current = rows.find(l => String(l.id) === id);
  useEffect(() => {
    const seller = current?.sellerId;
    if (!seller || seller in penalties) return;
    getPenalties(seller).then(
      p => setPenalties(m => ({ ...m, [seller]: p })),
      () => setPenalties(m => ({ ...m, [seller]: 'error' })),
    );
  }, [current?.sellerId, penalties]);

  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState<ModListing | null>(null);
  const decide = async (l: ModListing, status: Done, reason?: string) => {
    setBusy(true);
    try {
      await moderateListing(l.id, status, reason);
      toast('success', status === 'PUBLISHED' ? t('moderator.approved') : t('moderator.rejected'));
      setRejecting(null);
      queues.patch('pending', list => list.filter(x => x.id !== l.id), -1);
      setDone(d => ({ ...d, [status]: undefined }));
      ctx.afterChange(['listingStats', 'listingLogs']);
      // Làm tiếp bằng bàn phím: con trỏ vào mục kế tiếp của hàng chờ.
      window.setTimeout(() => document.querySelector<HTMLElement>('.adm-qitem[aria-current]')?.focus(), 0);
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        toast('error', t('moderator.conflict'));
        setRejecting(null);
        void queues.reload(['pending']);
      } else toast('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const detail = (key: string) => {
    const l = rows.find(x => String(x.id) === key);
    if (!l) return null;
    const open = l.status === 'PENDING_REVIEW';
    const found = scanWords(`${l.title}\n${l.description || ''}`, words);
    const price = prices[l.id];
    const pen = penalties[l.sellerId];
    const seller = userOf(l.sellerId);
    const lastLog = admin.data.listingLogs.find(x => x.listingId === l.id);
    const cat = l.category?.name ? translateCategoryName(l.category.name, t) : t('moderator.noCategory');
    return (
      <>
        <DetailTitle
          title={l.title}
          sub={`#${l.id} · ${cat} · ${t('moderator.sentAt', { time: dayTime(l.createdAt) })}`}
          status={t(`moderator.listingStatus.${l.status}`, { defaultValue: l.status })}
          tone={open ? 'warning' : l.status === 'REJECTED' ? 'danger' : 'success'}
        />
        <div className="adm-dtop">
          <Photo src={coverOf(l)} name={l.title} />
          <div>
            <p className="adm-price">{money(l.price)}</p>
            <p className="adm-muted">{conditionLabel(t, l)}</p>
            <h3>{t('moderator.quickChecks')}</h3>
            <Checks
              rows={[
                [
                  !found.length,
                  found.length
                    ? t('moderator.checkWordsFound', { words: found.join(', ') })
                    : t('moderator.checkWordsClean'),
                ],
                price === 'error'
                  ? [false, t('moderator.checkPriceError')]
                  : !price
                    ? [true, t('moderator.checkPriceLoading')]
                    : !price.available
                      ? [true, t('moderator.checkPriceNoData')]
                      : [
                          price.verdict !== 'HIGH',
                          t(price.verdict === 'HIGH' ? 'moderator.checkPriceHigh' : 'moderator.checkPriceOk', {
                            low: money(price.fairLow),
                            high: money(price.fairHigh),
                          }),
                        ],
                pen === 'error'
                  ? [false, t('moderator.checkPenaltyError')]
                  : !pen
                    ? [true, t('moderator.checkPenaltyLoading')]
                    : [
                        !pen.length,
                        pen.length
                          ? t('moderator.checkPenalties', { count: pen.length, reason: pen[0].reason || '' })
                          : t('moderator.checkNoPenalty'),
                      ],
                [!!coverOf(l), coverOf(l) ? t('moderator.checkHasPhoto') : t('moderator.checkNoPhoto')],
              ]}
            />
          </div>
        </div>
        <div>
          <h3>{t('moderator.description')}</h3>
          <p className="adm-text">{highlight(l.description || '—', found)}</p>
        </div>
        <div>
          <h3>{t('moderator.seller')}</h3>
          <Person
            name={nameOf(l.sellerId)}
            sub={seller ? [seller.studentCode, seller.email].filter(Boolean).join(' · ') : t('moderator.gone')}
          />
        </div>
        {open ? (
          <Decide>
            <Btn className="adm-btn-outline-danger" disabled={busy} onClick={() => setRejecting(l)}>
              {t('moderator.reject')}
            </Btn>
            <Btn
              variant="primary"
              disabled={busy}
              icon={<Check size={16} aria-hidden="true" />}
              onClick={() => void decide(l, 'PUBLISHED')}
            >
              {busy ? t('adminUI.processing') : t('moderator.approve')}
            </Btn>
          </Decide>
        ) : (
          <div className="adm-result">
            <strong>{t(`moderator.listingStatus.${l.status}`, { defaultValue: l.status })}</strong>
            {lastLog && (
              <>
                {' '}
                · {t('moderator.by', { name: nameOf(lastLog.actorId) })} · {dayTime(lastLog.createdAt)}
              </>
            )}
            {l.statusReason && (
              <>
                <br />
                {t('moderator.reasonIs', { reason: l.statusReason })}
              </>
            )}
          </div>
        )}
      </>
    );
  };

  const isQueue = tab === 'PENDING' || tab === 'PRICE';
  const doneTab = tab === 'PUBLISHED' || tab === 'REJECTED' ? tab : null;
  return (
    <>
      <PageHeader description={t('moderator.listingsDesc')} />
      <SplitView
        tabs={tabs}
        tab={tab}
        onTab={k => {
          setTab(k);
          setId('');
        }}
        items={items}
        selected={id}
        onSelect={setId}
        searchLabel={t('moderator.findListing')}
        hint={
          isQueue && items.length ? <Trans i18nKey="moderator.shortcutHint" components={{ k: <kbd /> }} /> : undefined
        }
        note={
          tab === 'PRICE'
            ? t('moderator.priceNote', { count: pending?.items.length ?? 0 })
            : tab === 'PENDING' && pending && pending.total > pending.items.length
              ? t('moderator.queueCapped', { shown: pending.items.length, total: pending.total })
              : undefined
        }
        error={doneTab ? doneError[doneTab] : queues.errors.pending}
        onRetry={() => (doneTab ? loadDone(doneTab) : void queues.reload(['pending']))}
        loading={doneTab ? !done[doneTab] : !pending}
        emptyDone={isQueue}
        renderDetail={detail}
        onShortcut={k => {
          if (!current || current.status !== 'PENDING_REVIEW' || busy) return;
          if (k === 'a') void decide(current, 'PUBLISHED');
          else setRejecting(current);
        }}
      />
      <ConfirmDialog
        open={!!rejecting}
        title={t('moderator.rejectTitle')}
        message={<strong>{rejecting?.title}</strong>}
        confirmLabel={t('moderator.reject')}
        requireReason
        reasonLabel={t('moderator.reasonToUser')}
        suggestions={[
          t('moderator.rejectReasons.photo'),
          t('moderator.rejectReasons.price'),
          t('moderator.rejectReasons.banned'),
          t('moderator.rejectReasons.contact'),
        ]}
        busy={busy}
        onCancel={() => setRejecting(null)}
        onConfirm={reason => rejecting && void decide(rejecting, 'REJECTED', reason)}
      />
    </>
  );
}
