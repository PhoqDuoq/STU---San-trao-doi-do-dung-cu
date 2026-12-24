// Trang "Đánh giá của tôi", hộp thoại chấm sao và dải nhắc đánh giá trong trò chuyện.
import { Fragment, useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as Tabs from '@radix-ui/react-tabs';
import axios from 'axios';
import { ImageOff, Star } from 'lucide-react';
import { errorText, getData, isDisplayableImageUrl, money, type Envelope, type Listing } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button, Feedback, Modal } from '@/shared/ui';
import { protectedApi } from '@/features/session/client';
import { useSession } from '@/features/session/Session';
import type { PublicSeller } from '@/features/listings/Pages';
import { timeAgo } from '@/features/listings/useSellerActivity';

/** Một giao dịch (cuộc trò chuyện đã hoàn tất); rating null = chờ đánh giá. role là vai trò của người kia. */
export interface ReviewTask {
  conversationId: number;
  listingId: number;
  otherUserId: number;
  role: 'SELLER' | 'BUYER';
  completedAt: string;
  rating: number | null;
  comment: string | null;
  reviewedAt: string | null;
}
type Role = ReviewTask['role'];
const TAGS = ['tagAccurate', 'tagOnTime', 'tagFriendly', 'tagFairPrice', 'tagFastReply'] as const;

async function authed<T>(request: Promise<{ data: Envelope<T> }>): Promise<T> {
  return (await request).data.data;
}
const reviewApi = {
  pending: (signal?: AbortSignal) => authed<ReviewTask[]>(protectedApi.get('/api/v1/reviews/pending', { signal })),
  mine: (signal?: AbortSignal) => authed<ReviewTask[]>(protectedApi.get('/api/v1/reviews/mine', { signal })),
  submit: (body: { conversationId: number; rating: number; comment: string | null }) =>
    authed<unknown>(protectedApi.post('/api/v1/reviews', body)),
};

/** Tên người kia và tin của giao dịch, tải theo từng dòng; lỗi (tin đã gỡ) thì dùng "Tin #id". */
function useTaskInfo(task: ReviewTask) {
  const { t } = useTranslation();
  const person = useResource(
    useCallback(
      signal => getData<PublicSeller>(`/api/v1/users/${task.otherUserId}/public`, signal),
      [task.otherUserId],
    ),
  );
  const listing = useResource(
    useCallback(signal => getData<Listing>(`/api/v1/listings/${task.listingId}`, signal), [task.listingId]),
  );
  return {
    name: person.data?.fullName || t('reviews.studentFallback', { id: task.otherUserId }),
    listing: listing.data,
    title: listing.data?.title || t('reviews.listingFallback', { id: task.listingId }),
  };
}
type TaskInfo = ReturnType<typeof useTaskInfo>;

function Thumb({ listing }: { listing?: Listing }) {
  const cover = listing?.images?.find(img => isDisplayableImageUrl(img.storageKey));
  return cover ? (
    <img className="ph" src={cover.storageKey} alt="" loading="lazy" />
  ) : (
    <span className="ph r-ph">
      <ImageOff aria-hidden="true" />
    </span>
  );
}

export function MyReviewsPage() {
  const { t } = useTranslation();
  const session = useSession();
  const location = useLocation();
  const userId = session.user?.id;
  useEffect(() => {
    document.title = `${t('reviews.title')} | STU Marketplace`;
  }, [t]);
  const lists = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        if (!userId) return null;
        const [pending, mine] = await Promise.all([reviewApi.pending(signal), reviewApi.mine(signal)]);
        return { pending, mine };
      },
      [userId],
    ),
  );
  const me = useResource(
    useCallback(
      signal => (userId ? getData<PublicSeller>(`/api/v1/users/${userId}/public`, signal) : Promise.resolve(null)),
      [userId],
    ),
  );
  const summary = useResource(
    useCallback(
      signal =>
        userId
          ? getData<{ averageRating: number; totalReviews: number }>(`/api/v1/reviews/user/${userId}/summary`, signal)
          : Promise.resolve(null),
      [userId],
    ),
  );
  const [done, setDone] = useState(false);
  const [role, setRole] = useState<Role>('SELLER');
  const [sent, setSent] = useState<ReviewTask[]>([]); // vừa gửi: chuyển sang "Đã đánh giá" ngay, không tải lại
  const [rating, setRating] = useState<{ task: ReviewTask; info: TaskInfo } | null>(null);
  const [note, setNote] = useState<{ text: string; at: number } | null>(null);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(null), 3200);
    return () => window.clearTimeout(id);
  }, [note]);
  if (session.status === 'guest')
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;

  const sentIds = new Set(sent.map(s => s.conversationId));
  const pending = (lists.data?.pending || []).filter(p => !sentIds.has(p.conversationId));
  const mine = [...sent, ...(lists.data?.mine || []).filter(m => !sentIds.has(m.conversationId))];
  const inMode = done ? mine : pending;
  const other = done ? pending : mine;
  const name = me.data?.fullName || session.user?.fullName || '';
  const roleLabel = (r: Role) => t(r === 'SELLER' ? 'reviews.seller' : 'reviews.buyer');

  return (
    <div className="container narrow rv-page">
      <nav className="breadcrumb" aria-label={t('common.breadcrumb')}>
        <Link to="/">{t('common.home')}</Link>
        <span aria-hidden="true">/</span>
        <span>{t('reviews.title')}</span>
      </nav>
      <section className="card seller-card rv-profile">
        {me.data?.avatarUrl && isDisplayableImageUrl(me.data.avatarUrl) ? (
          <img className="avatar xl-av" src={me.data.avatarUrl} alt="" />
        ) : (
          <span className="avatar xl-av" aria-hidden="true">
            {name.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <div className="sp-info">
          <h1>{name}</h1>
          <p className="rv-score">
            <strong>{(summary.data?.averageRating ?? 0).toFixed(1)}</strong>
            <Star size={16} aria-label={t('reviews.outOfFive')} />
            <span className="muted">{t('reviews.received', { count: summary.data?.totalReviews ?? 0 })}</span>
          </p>
        </div>
      </section>
      <section className="card" aria-labelledby="rv-title">
        <div className="rv-head">
          <h2 id="rv-title">
            <span key={bump} className={bump ? 'bump' : undefined}>
              {t(done ? 'reviews.done' : 'reviews.pending')} ({inMode.length})
            </span>
          </h2>
          <button type="button" className="link-btn rv-switch" onClick={() => setDone(d => !d)}>
            <span key={bump} className={bump ? 'bump' : undefined}>
              {t(done ? 'reviews.pending' : 'reviews.done')} ({other.length})
            </span>
          </button>
        </div>
        {lists.loading || session.status === 'loading' ? (
          <p className="muted" role="status">
            {t('reviews.loading')}
          </p>
        ) : lists.error ? (
          <Feedback error={lists.error} retry={lists.retry} />
        ) : (
          <Tabs.Root value={role} onValueChange={value => setRole(value as Role)}>
            <Tabs.List className="tabs half" data-on={role} aria-label={t('reviews.byRole')}>
              {(['SELLER', 'BUYER'] as const).map(r => (
                <Tabs.Trigger key={r} value={r}>
                  {roleLabel(r)} ({inMode.filter(x => x.role === r).length})
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            {(['SELLER', 'BUYER'] as const).map(r => {
              const rows = inMode.filter(x => x.role === r);
              // key theo chế độ: đổi Chờ/Đã đánh giá thì danh sách (hoặc khối trống) chạy lại rise.
              return (
                <Tabs.Content key={`${r}-${done}`} value={r}>
                  {rows.length ? (
                    <ul className="rv-list">
                      {rows.map((task, i) => (
                        <ReviewRow
                          key={task.conversationId}
                          task={task}
                          index={i}
                          roleLabel={roleLabel(r)}
                          onRate={info => setRating({ task, info })}
                          className={
                            task.conversationId === leaving
                              ? 'leaving'
                              : task.conversationId === fresh && done
                                ? 'fresh'
                                : undefined
                          }
                          onFlashEnd={() => setFresh(null)}
                        />
                      ))}
                    </ul>
                  ) : (
                    <div className="empty" role="status">
                      <Star size={48} aria-hidden="true" />
                      <h2>{t('reviews.emptyTitle')}</h2>
                      <p>{t('reviews.emptyDesc')}</p>
                      <Link className="button primary" to="/listings">
                        {t('reviews.explore')}
                      </Link>
                    </div>
                  )}
                </Tabs.Content>
              );
            })}
          </Tabs.Root>
        )}
      </section>
      {rating && (
        <RateDialog
          task={rating.task}
          info={rating.info}
          onClose={() => setRating(null)}
          onConflict={lists.retry}
          onDone={review => {
            const task = { ...rating.task, ...review, reviewedAt: new Date().toISOString() };
            // Dòng trượt ra rồi mới chuyển sang "Đã đánh giá" (sáng lên một lần ở đó); giảm chuyển động thì chuyển ngay.
            const move = () => {
              setSent(s => [task, ...s]);
              setLeaving(null);
              setFresh(task.conversationId);
              setBump(b => b + 1);
            };
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) move();
            else {
              setLeaving(task.conversationId);
              window.setTimeout(move, 320);
            }
            setNote({ text: t('reviews.thanks', { name: rating.info.name }), at: Date.now() });
            setRating(null);
          }}
        />
      )}
      {note && (
        <p key={note.at} role="status" className="toast">
          {note.text}
        </p>
      )}
    </div>
  );
}

function ReviewRow({
  task,
  index,
  roleLabel,
  onRate,
  className,
  onFlashEnd,
}: {
  task: ReviewTask;
  index: number;
  roleLabel: string;
  onRate: (info: TaskInfo) => void;
  className?: string;
  onFlashEnd: () => void;
}) {
  const { t, i18n } = useTranslation();
  const info = useTaskInfo(task);
  const href = `/listings/${task.listingId}`;
  const when = timeAgo(
    (task.rating ? task.reviewedAt : task.completedAt) || task.completedAt,
    i18n.language,
  ).toLocaleLowerCase(i18n.language);
  return (
    <li
      className={`rv-item ${className || ''}`}
      style={{ '--i': index % 12 } as CSSProperties}
      onAnimationEnd={event => {
        if (event.animationName === 'rv-flash') onFlashEnd();
      }}
    >
      <Link className="rv-ph" to={href} aria-label={t('favorites.viewAria', { title: info.title })} tabIndex={-1}>
        <Thumb listing={info.listing} />
      </Link>
      <div className="rv-body">
        <Link className="p-title" to={href}>
          {info.title}
        </Link>
        <small>
          {roleLabel}: <strong>{info.name}</strong> ·{' '}
          {t(task.rating ? 'reviews.reviewedAgo' : 'reviews.tradedAgo', { when })}
        </small>
        {task.rating ? (
          <>
            <p className="rv-given">
              <Stars n={task.rating} />
            </p>
            {task.comment && <p className="rv-note">{task.comment}</p>}
          </>
        ) : (
          info.listing && <strong className="p-price">{money(info.listing.price)}</strong>
        )}
      </div>
      {!task.rating && (
        <Button type="button" className="primary sm" onClick={() => onRate(info)}>
          {t('reviews.rate')}
        </Button>
      )}
    </li>
  );
}

function Stars({ n }: { n: number }) {
  const { t } = useTranslation();
  return (
    <span className="stars" role="img" aria-label={t('marketplace.ratingAria', { rating: n })}>
      {'★'.repeat(n)}
      {'☆'.repeat(5 - n)}
    </span>
  );
}

export function RateDialog({
  task,
  info,
  onClose,
  onDone,
  onConflict,
}: {
  task: ReviewTask;
  info: TaskInfo;
  onClose: () => void;
  onDone: (review: { rating: number; comment: string | null }) => void;
  onConflict?: () => void;
}) {
  const { t } = useTranslation();
  const uid = useId();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const tags = TAGS.map(k => t(`reviews.${k}`));
  const word = t(`reviews.word${stars}`);
  const toggle = (tag: string) => {
    const next = picked.includes(tag) ? picked.filter(x => x !== tag) : [...picked, tag];
    // Gợi ý đứng đầu ô nhận xét; phần người dùng tự gõ được giữ lại phía sau.
    const free = comment
      .split('. ')
      .filter(s => !tags.includes(s))
      .join('. ');
    setPicked(next);
    setComment([...next, free].filter(Boolean).join('. ').slice(0, 500));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!stars) {
      setError(t('reviews.needStars'));
      document.getElementById(`${uid}-5`)?.focus();
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const review = { rating: stars, comment: comment.trim() || null };
    try {
      await reviewApi.submit({ conversationId: task.conversationId, ...review });
      onDone(review);
    } catch (cause) {
      if (axios.isAxiosError(cause) && cause.response?.status === 409) {
        setError(t('reviews.already'));
        onConflict?.();
      } else setError(errorText(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Modal
      title={t(task.role === 'SELLER' ? 'reviews.rateSeller' : 'reviews.rateBuyer', { name: info.name })}
      open
      onOpenChange={open => {
        if (!open && !busy) onClose();
      }}
      trigger={<span hidden />}
    >
      <form className="rate-form" onSubmit={event => void submit(event)} noValidate>
        <div className="rv-item flat">
          <span className="rv-ph">
            <Thumb listing={info.listing} />
          </span>
          <div className="rv-body">
            <span className="p-title">{info.title}</span>
            {info.listing && <strong className="p-price">{money(info.listing.price)}</strong>}
          </div>
        </div>
        <fieldset>
          <legend>{t('reviews.question')}</legend>
          {/* Thứ tự 5→1 để CSS (row-reverse + ~) tô sáng các sao bên trái sao đang rê/chọn. */}
          <div className="star-pick">
            {[5, 4, 3, 2, 1].map(n => (
              <Fragment key={n}>
                <input
                  type="radio"
                  className="sr-only"
                  name={`${uid}-stars`}
                  id={`${uid}-${n}`}
                  value={n}
                  checked={stars === n}
                  onChange={() => {
                    setStars(n);
                    setError('');
                  }}
                />
                <label htmlFor={`${uid}-${n}`} title={t(`reviews.word${n}`)}>
                  <Star aria-hidden="true" />
                  <span className="sr-only">{t('reviews.starOption', { n, word: t(`reviews.word${n}`) })}</span>
                </label>
              </Fragment>
            ))}
          </div>
          <p className="star-word" aria-live="polite">
            {word}
          </p>
        </fieldset>
        <div className="pill-row rate-tags" role="group" aria-label={t('reviews.tagsLabel')}>
          {tags.map(tag => (
            <button
              key={tag}
              type="button"
              className="pill"
              aria-pressed={picked.includes(tag)}
              onClick={() => toggle(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
        <label>
          {t('reviews.commentLabel')}
          <textarea
            rows={3}
            maxLength={500}
            value={comment}
            onChange={event => setComment(event.target.value)}
            placeholder={t('reviews.commentPlaceholder')}
          />
        </label>
        <small className="hint rate-count" aria-live="polite">
          {comment.length}/500
        </small>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <Button type="button" disabled={busy} onClick={onClose}>
            {t('reviews.later')}
          </Button>
          <Button type="submit" className="primary" disabled={busy}>
            {busy ? t('common.processing') : t('reviews.send')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Dải nhỏ trong khung chat: giao dịch đã hoàn tất mà tôi chưa đánh giá. */
export function ChatReviewStrip({ conversationId }: { conversationId: number }) {
  const pending = useResource(useCallback(signal => reviewApi.pending(signal), []));
  const task = pending.data?.find(p => p.conversationId === conversationId);
  return task ? <StripBody task={task} /> : null;
}
function StripBody({ task }: { task: ReviewTask }) {
  const { t } = useTranslation();
  const info = useTaskInfo(task);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  if (sent) return null;
  return (
    <div className="chat-review-strip">
      <Star size={16} aria-hidden="true" />
      <span>{t('reviews.chatStrip')} · </span>
      <button type="button" className="link-btn" onClick={() => setOpen(true)}>
        {t('reviews.rateNow')}
      </button>
      {open && <RateDialog task={task} info={info} onClose={() => setOpen(false)} onDone={() => setSent(true)} />}
    </div>
  );
}
