// Trang chi tiết tin (ảnh, giá tham khảo, người bán, tin tương tự) và trang người bán.
import { ChatButton } from '@/features/chat/Chat';
import { sendMessage, startConversation } from '@/features/chat/api';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  ImageOff,
  Info,
  MessageCircle,
  Pencil,
  Phone,
  Send,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { ReportModal } from './ReportModal';
import * as Tabs from '@radix-ui/react-tabs';
import { activityState, timeAgo, useSellerActivity } from './useSellerActivity';
export { activityState, timeAgo };
import { useSession } from '@/features/session/Session';
import { useTranslation } from 'react-i18next';
import { translateCategoryName } from '@/shared/i18n';
import { getData, displayDate, errorText, isDisplayableImageUrl, money, type Listing, type Page } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button } from '@/shared/ui';
import { FavoriteButton } from '@/features/favorites/Favorites';
import { ProductCard } from '@/features/marketplace/components';
import { recordView } from '@/features/marketplace/userActivity';
export interface PublicSeller {
  id: number;
  fullName: string;
  avatarUrl?: string | null;
  faculty?: string | null;
  department?: string | null;
  bio?: string | null;
  handle?: string | null;
  phone?: string | null;
  active?: boolean;
  verificationStatus: string;
  studentVerified?: boolean;
  isStudentVerified?: boolean;
  createdAt: string;
  lastActiveAt?: string | null;
}
/** active chỉ false khi tài khoản không còn hoạt động; dữ liệu cũ thiếu trường thì coi như còn hoạt động. */
export const isGone = (seller?: PublicSeller | null) => seller?.active === false;
/** Số điện thoại chỉ có khi người bán cho phép; bấm mới hiện số. */
export function PhoneReveal({ phone }: { phone: string }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  return shown ? (
    <a className="button sm phone-reveal" href={`tel:${phone.replace(/\s/g, '')}`}>
      <Phone size={16} aria-hidden="true" />
      {phone}
    </a>
  ) : (
    <button type="button" className="button sm phone-reveal" onClick={() => setShown(true)}>
      <Phone size={16} aria-hidden="true" />
      {t('listing.showPhone')}
    </button>
  );
}
export const isVerified = (seller: PublicSeller) => seller.verificationStatus === 'VERIFIED';
export function validId(value: string | undefined): boolean {
  return !!value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}
export function PageFeedback({ title, message, retry }: { title: string; message: string; retry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="r2-feedback" role="alert">
      <h1>{title}</h1>
      <p>{message}</p>
      {retry && <Button onClick={retry}>{t('common.retry')}</Button>}
      <Link to="/listings" className="button">
        {t('common.backToExplore')}
      </Link>
    </div>
  );
}
export interface PriceCheck {
  available: boolean;
  newPrice: number;
  newLow: number;
  newHigh: number;
  sampleSize: number;
  fairLow: number;
  fairHigh: number;
  verdict: 'GOOD' | 'FAIR' | 'HIGH';
  sources: { title: string; source: string; price: number }[];
}
/** Vị trí (0–100%) của giá tin và khoảng hợp lý trên thanh giá, như demo. */
export function priceBar(price: number, low: number, high: number) {
  // Khoảng hợp lý luôn chiếm 30–70% thanh để 2 nhãn không dính nhau; giá lệch xa thì chấm dừng sát mép.
  const pin = 30 + ((price - low) / Math.max(high - low, 1)) * 40;
  return { pin: Math.min(96, Math.max(4, pin)), from: 30, to: 70 };
}
const shortMoney = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr` : `${Math.round(n / 1e3)}k`;
function PriceBox({ listing }: { listing: Listing }) {
  const { t } = useTranslation();
  const resource = useResource(
    useCallback(signal => getData<PriceCheck>(`/api/v1/listings/${listing.id}/price-check`, signal), [listing.id]),
  );
  const d = resource.data;
  if (!d?.available) return null; // đang tải, lỗi hoặc không đủ dữ liệu: ẩn hẳn
  const bar = priceBar(listing.price, d.fairLow, d.fairHigh);
  const tone = { GOOD: 'good', FAIR: 'ok', HIGH: 'high' }[d.verdict];
  return (
    <div className="market anim">
      <div className="mk-head">
        <span>{t('listing.fairPriceTitle')}</span>
        <span className="mk-tip">
          <button
            type="button"
            className="icon-btn sm-btn"
            aria-label={t('listing.fairPriceHow')}
            aria-describedby="mk-tip"
          >
            <Info size={16} aria-hidden="true" />
          </button>
          <span className="mk-tip-box" id="mk-tip" role="tooltip">
            <strong>{t('listing.fairPriceTitle')}</strong>
            {t('listing.fairPriceNote')}
          </span>
        </span>
        <span className={`mk-badge ${tone}`}>{t(`listing.verdict${d.verdict}`)}</span>
      </div>
      <div
        className="mk-bar"
        role="img"
        aria-label={t('listing.fairPriceAria', {
          price: money(listing.price),
          low: money(d.fairLow),
          high: money(d.fairHigh),
        })}
      >
        <span className="mk-range" style={{ left: `${bar.from}%`, width: `${bar.to - bar.from}%` }} />
        <span className="mk-pin" style={{ left: `${bar.pin}%` }}>
          <span>{shortMoney(listing.price)}</span>
        </span>
      </div>
      <div className="mk-labels">
        <span style={{ left: `${bar.from}%` }}>{shortMoney(d.fairLow)}</span>
        <span style={{ left: `${bar.to}%` }}>{shortMoney(d.fairHigh)}</span>
      </div>
    </div>
  );
}
function Gallery({ listing }: { listing: Listing }) {
  const { t } = useTranslation();
  const images = (listing.images || []).filter(img => isDisplayableImageUrl(img.storageKey));
  const n = images.length;
  const video = listing.images?.find(img => img.mimeType?.startsWith('video/'));
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const go = (step: number) => setIndex(i => (i + step + n) % n);
  const keys = (e: { key: string; preventDefault: () => void }) => {
    if (n > 1 && e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    }
    if (n > 1 && e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    }
  };
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoom(false);
      else keys(e);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  if (!n)
    return (
      <div className="gallery">
        <div className="gallery-main gallery-empty">
          <ImageOff size={56} strokeWidth={1.2} aria-hidden="true" />
          <p>{listing.images?.length ? t('listing.imageNotConnected') : t('listing.noProductImage')}</p>
        </div>
      </div>
    );
  const image = images[Math.min(index, n - 1)];
  return (
    <section className="gallery" aria-label={t('listing.productImages')} onKeyDown={keys}>
      <div className="gallery-main">
        <button
          type="button"
          className="gallery-zoom"
          onClick={() => setZoom(true)}
          aria-label={t('listing.clickToZoom')}
        >
          <img src={image.storageKey} alt={listing.title} />
        </button>
        {n > 1 && (
          <>
            <button type="button" className="g-nav prev" aria-label={t('listing.prevImage')} onClick={() => go(-1)}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button type="button" className="g-nav next" aria-label={t('listing.nextImage')} onClick={() => go(1)}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <span className="g-count">
              {index + 1}/{n}
            </span>
          </>
        )}
      </div>
      {n > 1 && (
        <div className="thumbs" aria-label={t('listing.thumbnailList')}>
          {images.map((img, i) => (
            <button
              key={img.id ?? i}
              type="button"
              aria-current={i === index}
              aria-label={t('listing.viewImage', { index: i + 1 })}
              onClick={() => setIndex(i)}
            >
              <img src={img.storageKey} alt="" />
            </button>
          ))}
        </div>
      )}
      {video && (
        <video
          className="gallery-video"
          src={video.storageKey}
          controls
          preload="metadata"
          aria-label={t('listing.productVideo')}
        />
      )}
      {zoom && (
        <div
          className="image-lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={listing.title}
          onClick={() => setZoom(false)}
        >
          <div className="image-lightbox-content" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              className="icon-button lightbox-close"
              autoFocus
              onClick={() => setZoom(false)}
              aria-label={t('listing.closeImage')}
            >
              <X size={20} aria-hidden="true" />
            </button>
            <img src={image.storageKey} alt={listing.title} />
          </div>
        </div>
      )}
    </section>
  );
}
function SellerBox({ id }: { id: number }) {
  const { t } = useTranslation();
  const seller = useResource(useCallback(signal => getData<PublicSeller>(`/api/v1/users/${id}/public`, signal), [id]));
  const sold = useResource(
    useCallback(
      signal => getData<Page<Listing>>('/api/v1/listings', signal, { sellerId: id, status: 'SOLD', page: 0, size: 1 }),
      [id],
    ),
  );
  const rating = useResource(
    useCallback(
      signal =>
        getData<{ averageRating: number | null; totalReviews: number }>(`/api/v1/reviews/user/${id}/summary`, signal),
      [id],
    ),
  );
  const stats = useResource(
    useCallback(
      signal =>
        getData<{ total: number; responded: number; responseRate: number | null }>(
          `/api/v1/conversations/user/${id}/response-stats`,
          signal,
        ),
      [id],
    ),
  );
  const { activity, text: activityText } = useSellerActivity(id, seller.data?.lastActiveAt);
  if (seller.loading)
    return (
      <div className="seller" role="status">
        {t('listing.loadingSeller')}
      </div>
    );
  if (seller.error || !seller.data)
    return (
      <div className="seller" role="alert">
        <p>{t('listing.sellerLoadError')}</p>
        <Button onClick={seller.retry}>{t('listing.reloadSeller')}</Button>
      </div>
    );
  const s = seller.data;
  const name = s.fullName || t('listing.stuSeller');
  const rate = stats.data?.responseRate;
  const status = [activityText, rate != null ? t('listing.responseRate', { rate }) : null].filter(Boolean).join(' · ');
  return (
    <div className="seller">
      {s.avatarUrl ? (
        <img className="avatar" src={s.avatarUrl} alt="" />
      ) : (
        <span className="avatar" aria-hidden="true">
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <div className="s-name">
        <strong>{name}</strong>
        {isGone(s) ? (
          <small className="gone-label">{t('listing.accountGone')}</small>
        ) : (
          status && (
            <small>
              {activity && <span className={`online ${activity === 'online' ? 'on' : ''}`} aria-hidden="true" />}
              {status}
            </small>
          )
        )}
      </div>
      <div className="s-stat">
        <strong>{sold.data ? sold.data.totalElements : '–'}</strong>
        <small>{t('listing.soldCount')}</small>
      </div>
      <div className="s-stat">
        {rating.data?.totalReviews ? (
          <>
            <strong>
              <Star size={14} className="star" aria-hidden="true" />
              {(rating.data.averageRating ?? 0).toFixed(1)}
            </strong>
            <small>{t('listing.reviewCount', { count: rating.data.totalReviews })}</small>
          </>
        ) : (
          <small>{t('listing.noReviews')}</small>
        )}
      </div>
      <Link className="button sm" to={`/sellers/${s.id}`}>
        {t('listing.viewSellerPage')}
      </Link>
      {s.phone && !isGone(s) && <PhoneReveal phone={s.phone} />}
    </div>
  );
}
function AskSeller({ listing }: { listing: Listing }) {
  const { t } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();
  const id = useId();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const quick = ['listing.quickAsk1', 'listing.quickAsk2', 'listing.quickAsk3', 'listing.quickAsk4'];
  return (
    <>
      <form
        className="ask"
        onSubmit={async e => {
          e.preventDefault();
          if (!text.trim() || busy) return;
          if (session.status !== 'authenticated') {
            navigate(`/login?redirect=${encodeURIComponent(`/listings/${listing.id}`)}`);
            return;
          }
          setBusy(true);
          setError('');
          try {
            const conversation = await startConversation(listing.id, listing.sellerId);
            await sendMessage(conversation.id, text);
            navigate(`/chat/${conversation.id}`);
          } catch (cause) {
            setError(errorText(cause));
            setBusy(false);
          }
        }}
      >
        <label className="sr-only" htmlFor={id}>
          {t('listing.askSeller')}
        </label>
        <input
          id={id}
          ref={input}
          value={text}
          maxLength={300}
          placeholder={t('listing.askSellerPlaceholder')}
          onChange={e => setText(e.target.value)}
          disabled={listing.status !== 'PUBLISHED'}
        />
        <button className="button primary sm" disabled={busy || !text.trim() || listing.status !== 'PUBLISHED'}>
          <Send size={16} aria-hidden="true" />
          {t('listing.send')}
        </button>
      </form>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      <div className="quick-asks">
        {quick.map(key => (
          <button
            key={key}
            type="button"
            className="pill"
            onClick={() => {
              setText(t(key));
              input.current?.focus();
            }}
          >
            {t(key)}
          </button>
        ))}
      </div>
    </>
  );
}
function SimilarListings({ listing }: { listing: Listing }) {
  const { t } = useTranslation();
  const categoryId = listing.category?.id;
  const resource = useResource(
    useCallback(
      signal =>
        getData<Page<Listing>>('/api/v1/listings', signal, {
          status: 'PUBLISHED',
          page: 0,
          size: 6,
          ...(categoryId ? { categoryId } : {}),
        }),
      [categoryId],
    ),
  );
  const items = (resource.data?.content || []).filter(item => item.id !== listing.id).slice(0, 5);
  if (!items.length) return null;
  return (
    <section className="card detail-card">
      <h2>{t('listing.similar')}</h2>
      <div className="product-grid similar-grid">
        {items.map(item => (
          <ProductCard key={item.id} listing={item} />
        ))}
      </div>
    </section>
  );
}
export function ListingDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  if (!validId(id))
    return (
      <section className="container r2-page">
        <PageFeedback title={t('listing.notFound')} message={t('listing.invalidUrl')} />
      </section>
    );
  return <ListingDetail key={id} id={Number(id)} />;
}
function ListingDetail({ id }: { id: number }) {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const resource = useResource(useCallback(signal => getData<Listing>(`/api/v1/listings/${id}`, signal), [id]));
  const [reportOpen, setReportOpen] = useState(false);
  useEffect(() => {
    document.title = resource.data ? `${resource.data.title} | STU Marketplace` : t('listing.detailTitle');
  }, [resource.data, t]);
  // Ghi lịch sử xem (chờ phiên xác định xong để biết có phải tin của chính mình không).
  const viewed = resource.data;
  useEffect(() => {
    if (viewed && session.status !== 'loading' && viewed.sellerId !== session.user?.id)
      void recordView(viewed.id, viewed.category?.id ?? null);
  }, [viewed, session.status, session.user?.id]);
  if (resource.loading)
    return (
      <div className="container r2-page r2-loading" role="status">
        <div className="detail-skeleton" aria-hidden="true" />
        <p>{t('listing.loading')}</p>
      </div>
    );
  if (resource.error)
    return (
      <section className="container r2-page">
        <PageFeedback title={t('listing.cannotView')} message={resource.error} retry={resource.retry} />
      </section>
    );
  const listing = resource.data;
  if (!listing)
    return (
      <section className="container r2-page">
        <PageFeedback title={t('listing.noData')} message={t('listing.noDataDesc')} retry={resource.retry} />
      </section>
    );
  const conditionKey: Record<string, string> = {
    NEW: 'common.conditionNew',
    LIKE_NEW: 'common.conditionLikeNew',
    USED: 'common.conditionUsed',
  };
  const condition = t(conditionKey[listing.itemCondition] || 'common.conditionUnknown');
  const isOwner = session.user?.id === listing.sellerId;
  const posted = listing.publishedAt || listing.createdAt;
  return (
    <div className="container detail-page">
      <nav className="crumbs" aria-label={t('common.breadcrumb')}>
        <Link to="/">{t('common.home')}</Link>
        {listing.category && (
          <>
            <span aria-hidden="true">/</span>
            <Link to={`/listings?categoryId=${listing.category.id}`}>
              {translateCategoryName(listing.category.name, t)}
            </Link>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span aria-current="page">{listing.title}</span>
      </nav>
      <div className="card detail-top">
        <Gallery listing={listing} />
        <section className="d-info" aria-label={t('listing.summary')}>
          <div className="d-title-row">
            <h1>{listing.title}</h1>
            <FavoriteButton id={listing.id} title={listing.title} />
          </div>
          <p className="muted">
            {condition}
            {listing.conditionPercent != null &&
              ` · ${t('listing.conditionPercent', { percent: listing.conditionPercent })}`}
          </p>
          <p className="d-price">{money(listing.price)}</p>
          <PriceBox key={listing.id} listing={listing} />
          <p className="d-meta">
            <Clock size={18} aria-hidden="true" />
            <time dateTime={posted}>{t('listing.postedAgo', { time: timeAgo(posted, i18n.language || 'vi') })}</time>
          </p>
          {isOwner ? (
            <div className="owner-actions">
              <Link className="button primary" to={`/listings/${listing.id}/edit`}>
                <Pencil size={18} aria-hidden="true" />
                {t('listing.editListing')}
              </Link>
              <Link className="button" to="/my-listings">
                {t('nav.myListings')}
              </Link>
            </div>
          ) : (
            <ChatButton listing={listing} />
          )}
          <p className="safety-line">
            <ShieldCheck size={16} aria-hidden="true" />
            {t('listing.safetyLine')} <Link to="/safety">{t('marketplace.readSafetyGuide')}</Link>
          </p>
          <SellerBox id={listing.sellerId} />
          {!isOwner && <AskSeller listing={listing} />}
        </section>
      </div>
      <section className="card detail-card">
        <h2>{t('listing.description')}</h2>
        <p className="desc">{listing.description || t('listing.noDescription')}</p>
        <h2 className="mt">{t('listing.details')}</h2>
        <dl className="specs">
          <div>
            <dt>{t('common.category')}</dt>
            <dd>{translateCategoryName(listing.category?.name, t)}</dd>
          </div>
          <div>
            <dt>{t('common.condition')}</dt>
            <dd>
              {condition}
              {listing.conditionPercent != null && ` · ${listing.conditionPercent}%`}
            </dd>
          </div>
          <div>
            <dt>{t('listing.postedDate')}</dt>
            <dd>{displayDate(posted)}</dd>
          </div>
        </dl>
        {!isOwner && (
          <button type="button" className="link-btn danger" onClick={() => setReportOpen(true)}>
            <Flag size={16} aria-hidden="true" />
            {t('listing.reportListing')}
          </button>
        )}
      </section>
      <SimilarListings listing={listing} />
      <ReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="LISTING"
        targetId={listing.id}
        targetLabel={listing.title}
      />
    </div>
  );
}
/** Đường dẫn tên gợi nhớ /u/:handle: tra ra id rồi hiện đúng trang người bán. */
export function SellerByHandlePage() {
  const { t } = useTranslation();
  const { handle = '' } = useParams();
  const resource = useResource(
    useCallback(
      signal => getData<PublicSeller>(`/api/v1/users/by-handle/${encodeURIComponent(handle)}/public`, signal),
      [handle],
    ),
  );
  if (resource.loading)
    return (
      <section className="container seller-page">
        <p role="status" className="r2-loading">
          {t('listing.loadingProfile')}
        </p>
      </section>
    );
  if (!resource.data)
    return (
      <section className="container r2-page">
        <PageFeedback
          title={t('listing.profileError')}
          message={resource.error || t('common.noData')}
          retry={resource.retry}
        />
      </section>
    );
  return <SellerProfile key={resource.data.id} id={resource.data.id} />;
}
export function SellerProfilePage() {
  const { id } = useParams();
  if (!validId(id))
    return (
      <section className="container r2-page">
        <PageFeedback title="Không tìm thấy người bán" message="Đường dẫn hồ sơ không hợp lệ." />
      </section>
    );
  return <SellerProfile key={id} id={Number(id)} />;
}
interface ReviewSummary {
  averageRating: number | null;
  totalReviews: number;
  ratingBreakdown?: Record<string, number>;
}
interface Review {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
}
function SellerProfile({ id }: { id: number }) {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();
  const [reportOpen, setReportOpen] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState('');
  const resource = useResource(
    useCallback(signal => getData<PublicSeller>(`/api/v1/users/${id}/public`, signal), [id]),
  );
  const activeListings = useResource(
    useCallback(
      signal =>
        getData<Page<Listing>>('/api/v1/listings', signal, { sellerId: id, status: 'PUBLISHED', page: 0, size: 50 }),
      [id],
    ),
  );
  const soldListings = useResource(
    useCallback(
      signal => getData<Page<Listing>>('/api/v1/listings', signal, { sellerId: id, status: 'SOLD', page: 0, size: 50 }),
      [id],
    ),
  );
  const summary = useResource(
    useCallback(signal => getData<ReviewSummary>(`/api/v1/reviews/user/${id}/summary`, signal), [id]),
  );
  const reviews = useResource(
    useCallback(signal => getData<Page<Review>>(`/api/v1/reviews/user/${id}`, signal, { page: 0, size: 20 }), [id]),
  );
  const stats = useResource(
    useCallback(
      signal => getData<{ responseRate: number | null }>(`/api/v1/conversations/user/${id}/response-stats`, signal),
      [id],
    ),
  );
  const { activity, text: activityText } = useSellerActivity(id, resource.data?.lastActiveAt);
  useEffect(() => {
    document.title = t('listing.sellerProfileTitle');
  }, [t]);
  if (resource.loading)
    return (
      <section className="container seller-page">
        <p role="status" className="r2-loading">
          {t('listing.loadingProfile')}
        </p>
      </section>
    );
  if (resource.error || !resource.data)
    return (
      <section className="container seller-page">
        <PageFeedback
          title={t('listing.profileError')}
          message={resource.error || t('common.noData')}
          retry={resource.retry}
        />
      </section>
    );
  const seller = resource.data;
  const name = seller.fullName || t('listing.stuSeller');
  const isSelf = session.user?.id === id;
  const activeItems = activeListings.data?.content || [];
  const soldItems = soldListings.data?.content || [];
  const joined = new Date(seller.createdAt);
  const joinedText = Number.isNaN(joined.getTime())
    ? null
    : t('listing.joinedMonth', { date: `${String(joined.getMonth() + 1).padStart(2, '0')}/${joined.getFullYear()}` });
  const gone = isGone(seller);
  const meta = [
    gone ? null : activityText,
    joinedText,
    isVerified(seller) ? t('listing.verifiedStuStudent') : null,
    seller.faculty,
  ]
    .filter(Boolean)
    .join(' · ');
  const total = summary.data?.totalReviews ?? 0;
  const rate = stats.data?.responseRate;
  const openChat = async () => {
    if (session.status !== 'authenticated') {
      navigate(`/login?redirect=${encodeURIComponent(`/sellers/${id}`)}`);
      return;
    }
    setChatBusy(true);
    setChatError('');
    try {
      const conversation = await startConversation(activeItems[0].id, id);
      navigate(`/chat/${conversation.id}`);
    } catch (cause) {
      setChatError(errorText(cause));
      setChatBusy(false);
    }
  };
  const grid = (items: Listing[], loading: boolean, empty: string, sold = false) =>
    loading ? (
      <p role="status">{t('listing.loadingListings')}</p>
    ) : items.length ? (
      <div
        className={`product-grid seller-grid ${sold ? 'sold-grid' : ''}`}
        style={sold ? { ['--sold-label' as string]: JSON.stringify(t('listing.sold')) } : undefined}
      >
        {items.map(item => (
          <ProductCard key={item.id} listing={item} />
        ))}
      </div>
    ) : (
      <p className="tab-empty">{empty}</p>
    );
  return (
    <section className="container seller-page">
      <div className="card seller-card">
        {seller.avatarUrl ? (
          <img className="avatar xl-av" src={seller.avatarUrl} alt={name} />
        ) : (
          <span className="avatar xl-av" aria-hidden="true">
            {name.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <div className="sp-info">
          <h1>{name}</h1>
          {gone && <p className="gone-label">{t('listing.accountGone')}</p>}
          {meta && (
            <p className="muted">
              {!gone && activity && (
                <span className={`online ${activity === 'online' ? 'on' : ''}`} aria-hidden="true" />
              )}
              {meta}
            </p>
          )}
          {seller.bio && <p className="sp-bio">{seller.bio}</p>}
          <div className="sp-stats">
            <div>
              {total ? (
                <strong>
                  <Star size={16} className="star" aria-hidden="true" />
                  {(summary.data?.averageRating ?? 0).toFixed(1)}
                </strong>
              ) : (
                <strong>–</strong>
              )}
              <small>{total ? t('listing.reviewCount', { count: total }) : t('listing.noReviews')}</small>
            </div>
            <div>
              <strong>{soldListings.data ? soldListings.data.totalElements : '–'}</strong>
              <small>{t('listing.soldCount')}</small>
            </div>
            <div>
              <strong>{rate != null ? `${rate}%` : '–'}</strong>
              <small>{t('listing.chatResponse')}</small>
            </div>
          </div>
          {!isSelf && (
            <button type="button" className="link-btn" onClick={() => setReportOpen(true)}>
              <Flag size={14} aria-hidden="true" />
              {t('listing.reportUser')}
            </button>
          )}
        </div>
        <div className="sp-actions">
          {isSelf ? (
            <Link className="button primary" to="/account/profile">
              <Pencil size={18} aria-hidden="true" />
              {t('nav.editProfile')}
            </Link>
          ) : (
            !gone &&
            activeItems.length > 0 && (
              <Button className="primary" disabled={chatBusy} onClick={openChat}>
                <MessageCircle size={18} aria-hidden="true" />
                {t('listing.chat')}
              </Button>
            )
          )}
          {!isSelf && !gone && seller.phone && <PhoneReveal phone={seller.phone} />}
          {chatError && (
            <p role="alert" className="field-error">
              {chatError}
            </p>
          )}
        </div>
      </div>
      <Tabs.Root className="card" defaultValue="active">
        <Tabs.List className="tabs" aria-label={t('listing.sellerProfileTitle')}>
          <Tabs.Trigger value="active">
            {t('listing.activeListings')} ({activeListings.data?.totalElements ?? 0})
          </Tabs.Trigger>
          <Tabs.Trigger value="sold">
            {t('listing.sold')} ({soldListings.data?.totalElements ?? 0})
          </Tabs.Trigger>
          <Tabs.Trigger value="reviews">
            {t('listing.reviewsTab')} ({total})
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="active">
          {grid(activeItems, activeListings.loading, t('listing.noActiveListings'))}
        </Tabs.Content>
        <Tabs.Content value="sold">
          {grid(soldItems, soldListings.loading, t('listing.noSoldListings'), true)}
        </Tabs.Content>
        <Tabs.Content value="reviews">
          {total > 0 && (
            <div className="rating-summary">
              <div className="rs-score">
                <strong>{(summary.data?.averageRating ?? 0).toFixed(1)}</strong>
                <span className="stars" aria-hidden="true">
                  {'★'.repeat(Math.round(summary.data?.averageRating ?? 0))}
                </span>
                <small>{t('listing.reviewCount', { count: total })}</small>
              </div>
              <ul className="rs-bars">
                {[5, 4, 3, 2, 1].map(star => {
                  const n = Number(summary.data?.ratingBreakdown?.[star] ?? 0);
                  return (
                    <li key={star}>
                      <span>{star}★</span>
                      <span className="rs-track" role="img" aria-label={t('listing.starCount', { star, count: n })}>
                        <span style={{ width: `${(n / total) * 100}%` }} />
                      </span>
                      <span>{n}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {reviews.loading ? (
            <p role="status">{t('listing.loadingReviews')}</p>
          ) : reviews.data?.content.length ? (
            <ul className="reviews">
              {reviews.data.content.map(r => (
                <li key={r.id}>
                  <div>
                    <span className="stars" role="img" aria-label={t('listing.ratingStars', { rating: r.rating })}>
                      {'★'.repeat(r.rating)}
                      {'☆'.repeat(5 - r.rating)}
                    </span>{' '}
                    <time className="muted" dateTime={r.createdAt}>
                      {timeAgo(r.createdAt, i18n.language || 'vi')}
                    </time>
                    {r.comment && <p>{r.comment}</p>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tab-empty">{t('listing.noReviewsYet')}</p>
          )}
        </Tabs.Content>
      </Tabs.Root>
      <ReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="USER"
        targetId={id}
        targetLabel={name}
      />
    </section>
  );
}
