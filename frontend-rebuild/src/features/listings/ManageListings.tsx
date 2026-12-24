// Trang "Tin của tôi": chia tab theo trạng thái và các thao tác được phép ở từng trạng thái (actionsFor).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flag, ImageOff, Plus, FileText } from 'lucide-react';
import { useSession } from '@/features/session/Session';
import { sessionGeneration, isCurrentSession } from '@/features/session/client';
import { errorText, getData, isDisplayableImageUrl, money, type Listing } from '@/shared/api';
import type { PublicSeller } from './Pages';
import { translateCategoryName } from '@/shared/i18n';
import { useResource } from '@/shared/useResource';
import { Button, Feedback, Modal } from '@/shared/ui';
import { Pagination } from '@/features/marketplace/components';
import { timeAgo } from './useSellerActivity';
import { markRejectedListingsSeen, ownerApi, statusLabels, useUnseenRejectedListingsCount } from './ownerApi';
import { OwnerGate } from './OwnerPages';

export const TABS = {
  active: ['PUBLISHED'],
  pending: ['PENDING_REVIEW', 'PENDING_PAYMENT', 'DRAFT'],
  rejected: ['REJECTED', 'REMOVED'],
  hidden: ['HIDDEN'],
  sold: ['SOLD'],
} as const;
export type Tab = keyof typeof TABS;
const TAB_KEYS = Object.keys(TABS) as Tab[];
export const tabOf = (status: string): Tab | undefined =>
  TAB_KEYS.find(tab => (TABS[tab] as readonly string[]).includes(status));

export type Action = 'view' | 'edit' | 'editAgain' | 'hide' | 'sold' | 'unhide' | 'review' | 'reviewAgain' | 'delete';
/** Nút theo trạng thái thật của tin (người bán tự đánh dấu "Đã bán", không có luồng giao dịch). */
export function actionsFor(listing: Pick<Listing, 'status' | 'publishedAt'>): Action[] {
  switch (listing.status) {
    case 'PUBLISHED':
      return ['view', 'edit', 'hide', 'sold'];
    case 'PENDING_REVIEW':
    case 'PENDING_PAYMENT':
      return ['edit', 'delete'];
    case 'DRAFT':
      return ['edit', 'review', 'delete'];
    case 'REJECTED':
      return ['editAgain', 'reviewAgain', 'delete'];
    // Tin chưa được duyệt phải sửa và gửi duyệt lại mới hiện được.
    case 'HIDDEN':
      return listing.publishedAt ? ['unhide', 'sold'] : ['edit'];
    case 'SOLD':
      return ['view'];
    default:
      return []; // REMOVED: chỉ hiện lý do
  }
}

export function MyListingsPage() {
  return (
    <OwnerGate>
      <MyListings />
    </OwnerGate>
  );
}

function MyListings() {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const rawTab = params.get('tab');
  const tab: Tab = rawTab && rawTab in TABS ? (rawTab as Tab) : notice ? 'pending' : 'active';
  const raw = Number(params.get('page') || 0);
  const page = Number.isSafeInteger(raw) && raw >= 0 ? raw : 0;
  const [revision, setRevision] = useState(0);
  const [toast, setToast] = useState(notice || '');
  const refresh = () => setRevision(r => r + 1);
  const userId = session.user?.id;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const resource = useResource(
    useCallback(signal => ownerApi.mine(page, signal, TABS[tab]), [page, tab, userId, revision]),
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const counts = useResource(useCallback(signal => ownerApi.counts(signal), [userId, revision]));
  const ids = (resource.data?.content || []).map(l => l.id).join(',');
  const stats = useResource(
    useCallback(signal => (ids ? ownerApi.stats(ids.split(',').map(Number), signal) : Promise.resolve([])), [ids]),
  );
  const unseenRejected = useUnseenRejectedListingsCount();
  useEffect(() => {
    document.title = t('listing.myListingsTitle');
  }, [t]);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (tab === 'rejected' && userId && resource.data?.content.length)
      markRejectedListingsSeen(
        userId,
        resource.data.content.map(l => l.id),
      );
  }, [tab, userId, resource.data]);
  const count = (key: Tab) => TABS[key].reduce((sum, status) => sum + (counts.data?.[status] || 0), 0);
  const name = session.user?.fullName || '';
  const statOf = (id: number) => stats.data?.find(s => s.listingId === id);

  return (
    <div className="container narrow manage-page">
      <section className="card">
        <nav className="breadcrumb" aria-label={t('common.breadcrumb')}>
          <Link to="/">{t('common.home')}</Link>
          <span aria-hidden="true">/</span>
          <span>{t('listing.myListingsHeading')}</span>
        </nav>
        <div className="me-head">
          <span className="avatar lg" aria-hidden="true">
            {name.trim().charAt(0).toUpperCase() || '?'}
          </span>
          <div>
            <strong>{name}</strong>
            <small>
              {session.user?.verificationStatus === 'VERIFIED' ? t('manage.verified') : t('manage.student')}
            </small>
          </div>
          <Link className="post-btn push" to="/listings/new">
            <Plus size={18} aria-hidden="true" />
            {t('nav.postItem')}
          </Link>
        </div>
        {unseenRejected > 0 && tab !== 'rejected' && (
          <div role="alert" className="manage-alert">
            {t('listing.rejectedNotice', { count: unseenRejected })}{' '}
            <button type="button" className="link-btn" onClick={() => setParams({ tab: 'rejected' })}>
              {t('manage.viewRejected')}
            </button>
          </div>
        )}
        <div className="tabs scroll" role="tablist" aria-label={t('manage.statusTabs')}>
          {TAB_KEYS.map(key => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setParams(key === 'active' ? {} : { tab: key })}
            >
              {t(`manage.tab.${key}`)}
              {counts.data ? ` (${count(key)})` : ''}
            </button>
          ))}
        </div>
        <div role="tabpanel" aria-label={t(`manage.tab.${tab}`)}>
          {tab === 'hidden' && <p className="muted">{t('manage.hiddenNote')}</p>}
          {resource.loading ? (
            <p role="status" className="r2-loading">
              {t('listing.loadingMine')}
            </p>
          ) : resource.error ? (
            <Feedback error={resource.error} retry={resource.retry} />
          ) : resource.data?.content.length ? (
            <>
              <div className="manage-list">
                {resource.data.content.map(listing => {
                  const cover = listing.images?.find(img => isDisplayableImageUrl(img.storageKey));
                  const stat = statOf(listing.id);
                  const rowTab = tabOf(listing.status) || 'hidden';
                  return (
                    <article className="row" key={listing.id}>
                      <div className="r-media">
                        {cover ? (
                          <img src={cover.storageKey} alt="" loading="lazy" />
                        ) : (
                          <span className="r-ph">
                            <ImageOff aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <div className="r-body">
                        <span className={`status s-${rowTab}`}>
                          {t(`listingStatus.${listing.status}`, statusLabels[listing.status] || listing.status)}
                        </span>
                        <strong className="p-title">{listing.title}</strong>
                        <strong className="p-price">{money(listing.price)}</strong>
                        <p className="p-cond">
                          {translateCategoryName(listing.category?.name, t)} ·{' '}
                          {t('manage.posted', {
                            ago: timeAgo(listing.publishedAt || listing.createdAt, i18n.language || 'vi'),
                          })}
                        </p>
                        {rowTab === 'rejected' ? (
                          <p className="reject-note">
                            <Flag size={14} aria-hidden="true" />
                            {t('manage.reason', { reason: listing.statusReason || t('manage.noReason') })}
                          </p>
                        ) : (
                          stat && (
                            <p className="p-cond">{t('manage.stats', { views: stat.views, chats: stat.chats })}</p>
                          )
                        )}
                      </div>
                      <ListingActions
                        listing={listing}
                        done={message => {
                          setToast(message);
                          refresh();
                        }}
                      />
                    </article>
                  );
                })}
              </div>
              <Pagination
                page={resource.data.page}
                totalPages={resource.data.totalPages}
                update={next =>
                  setParams({ ...(tab === 'active' ? {} : { tab }), ...(next ? { page: String(next) } : {}) })
                }
              />
            </>
          ) : (
            <div className="empty" role="status">
              <FileText size={48} aria-hidden="true" />
              <h2>{t('manage.emptyTitle')}</h2>
              <p>{t('manage.emptyDesc')}</p>
              <Link className="button primary" to="/listings/new">
                {t('nav.postItem')}
              </Link>
            </div>
          )}
        </div>
        {toast && (
          <p className="toast" role="status">
            {toast}
          </p>
        )}
      </section>
    </div>
  );
}

function ListingActions({ listing, done }: { listing: Listing; done: (message: string) => void }) {
  const { t } = useTranslation();
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const [buyer, setBuyer] = useState<number | null>(null);
  const sold = useRef(false); // tin đã SOLD, chỉ còn bước ghi người mua
  const actions = actionsFor(listing);
  if (!actions.length) return null;
  const close = () => {
    setAction(null);
    if (sold.current) done(t('manage.done.sold'));
  };
  const run = async (current: Action) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const origin = sessionGeneration();
    try {
      if (current === 'delete') await ownerApi.remove(listing.id);
      else if (current === 'review' || current === 'reviewAgain') {
        if (!(await ownerApi.submitOrPay(listing.id))) return;
      } else if (current === 'sold') {
        if (!sold.current) {
          await ownerApi.status(listing.id, 'SOLD');
          sold.current = true;
        }
        // Lỗi ở bước này không được làm mất trạng thái đã bán: giữ hộp thoại để thử lại riêng bước ghi người mua.
        if (buyer)
          try {
            await ownerApi.completeSale(buyer);
          } catch (cause) {
            setError(`${t('manage.completeFailed')} ${errorText(cause)}`);
            return;
          }
      } else await ownerApi.status(listing.id, current === 'hide' ? 'HIDDEN' : 'PUBLISHED');
      if (isCurrentSession(origin)) {
        setAction(null);
        done(t(`manage.done.${current}`));
      }
    } catch (cause) {
      setError(`${errorText(cause)} ${t('listing.retryHint')}`);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="r-actions m-actions">
      {actions.map(a =>
        a === 'view' ? (
          <Link key={a} className="button sm" to={`/listings/${listing.id}`}>
            {t('manage.action.view')}
          </Link>
        ) : a === 'edit' || a === 'editAgain' ? (
          <Link key={a} className="button sm" to={`/listings/${listing.id}/edit`}>
            {t(`manage.action.${a}`)}
          </Link>
        ) : (
          <button
            key={a}
            type="button"
            className={`button sm ${a === 'delete' ? 'danger-btn' : ''}`}
            onClick={() => {
              setError('');
              setBuyer(null);
              setAction(a);
            }}
          >
            {t(`manage.action.${a}`)}
          </button>
        ),
      )}
      <Modal
        title={action ? t(`manage.action.${action}`) : ''}
        open={!!action}
        onOpenChange={open => {
          if (!busy && !open) close();
        }}
        trigger={<span hidden />}
      >
        <p>
          {t('listing.applyTo', { title: listing.title })}{' '}
          {action === 'delete'
            ? t('manage.deleteWarning')
            : action === 'sold'
              ? t('listing.soldWarning')
              : t('listing.serverConfirmNote')}
        </p>
        {action === 'sold' && (
          <BuyerChoice listingId={listing.id} value={buyer} onChange={setBuyer} locked={busy || sold.current} />
        )}
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <Button type="button" disabled={busy} onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button
            className={action === 'delete' ? 'primary danger' : 'primary'}
            disabled={busy}
            onClick={() => action && void run(action)}
          >
            {busy ? t('common.processing') : t('common.confirm')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

/** Chọn người đã nhắn về tin làm người mua; mặc định "người ngoài / không nhớ" thì không ghi giao dịch. */
function BuyerChoice({
  listingId,
  value,
  onChange,
  locked,
}: {
  listingId: number;
  value: number | null;
  onChange: (conversationId: number | null) => void;
  locked: boolean;
}) {
  const { t, i18n } = useTranslation();
  const buyers = useResource(useCallback(signal => ownerApi.buyers(listingId, signal), [listingId]));
  return (
    <fieldset className="buyer-pick" disabled={locked}>
      <legend>{t('manage.soldTo')}</legend>
      {buyers.loading && (
        <p className="muted" role="status">
          {t('manage.loadingBuyers')}
        </p>
      )}
      {buyers.error && (
        <p className="field-error">
          {buyers.error}{' '}
          <button type="button" className="link-btn" onClick={buyers.retry}>
            {t('common.retry')}
          </button>
        </p>
      )}
      {buyers.data?.map(b => (
        <label key={b.conversationId}>
          <input
            type="radio"
            name={`buyer-${listingId}`}
            checked={value === b.conversationId}
            onChange={() => onChange(b.conversationId)}
          />
          <BuyerName id={b.buyerId} />
          <small className="muted">{timeAgo(b.lastMessageAt, i18n.language)}</small>
        </label>
      ))}
      <label>
        <input type="radio" name={`buyer-${listingId}`} checked={value === null} onChange={() => onChange(null)} />
        {t('manage.soldOutside')}
      </label>
    </fieldset>
  );
}
function BuyerName({ id }: { id: number }) {
  const { t } = useTranslation();
  const person = useResource(useCallback(signal => getData<PublicSeller>(`/api/v1/users/${id}/public`, signal), [id]));
  return <strong>{person.data?.fullName || t('reviews.studentFallback', { id })}</strong>;
}
