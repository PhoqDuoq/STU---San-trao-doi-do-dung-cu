// Trang lịch sử xem tin và trang tìm kiếm đã lưu.
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bookmark, History, Search, X } from 'lucide-react';
import { errorText, getData, type Listing } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Feedback, SkeletonGrid } from '@/shared/ui';
import { useSession } from '@/features/session/Session';
import { ListingRow } from './components';
import { clearViews, LIMITS, removeSearch, searches, views, type SearchEntry } from './userActivity';

function Crumbs({ label }: { label: string }) {
  const { t } = useTranslation();
  return (
    <nav className="breadcrumb" aria-label={t('common.breadcrumb')}>
      <Link to="/">{t('common.home')}</Link>
      <span aria-hidden="true">/</span>
      <span>{label}</span>
    </nav>
  );
}

export function HistoryPage() {
  const { t } = useTranslation();
  const session = useSession();
  useEffect(() => {
    document.title = `${t('activity.historyTitle')} | STU Marketplace`;
  }, [t]);
  // Tải từng tin qua API chi tiết; tin đã xóa/ẩn (lỗi) thì bỏ qua.
  const history = useResource(
    useCallback(
      async (signal: AbortSignal) => {
        const list = await views();
        const items = await Promise.all(
          list.map(v => getData<Listing>(`/api/v1/listings/${v.listingId}`, signal).catch(() => null)),
        );
        return items.filter((l): l is Listing => !!l);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      },
      [session.status],
    ),
  );
  const [cleared, setCleared] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean; at: number } | null>(null);
  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(null), 3200);
    return () => window.clearTimeout(id);
  }, [note]);
  const clear = () =>
    clearViews()
      .then(() => {
        setCleared(true);
        setNote({ text: t('activity.historyCleared'), at: Date.now() });
      })
      .catch(cause => setNote({ text: errorText(cause), error: true, at: Date.now() }));
  const items = cleared ? [] : history.data || [];
  return (
    <div className="container narrow activity-page">
      <section className="card">
        <Crumbs label={t('activity.historyTitle')} />
        <div className="results-head">
          <h1>{t('activity.historyTitle')}</h1>
          {items.length > 0 && (
            <button type="button" className="link-btn" onClick={() => void clear()}>
              {t('activity.clearHistory')}
            </button>
          )}
        </div>
        {history.loading ? (
          <div className="results list" role="status" aria-busy="true">
            <span className="sr-only">{t('activity.historyLoading')}</span>
            {[0, 1, 2, 3].map(i => (
              <div className="row row-skel" key={i} aria-hidden="true">
                <div className="r-media" />
                <div className="r-body">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            ))}
          </div>
        ) : history.error ? (
          <Feedback error={history.error} retry={history.retry} />
        ) : items.length ? (
          <div className="results list row-list">
            {items.map((l, i) => (
              <ListingRow key={l.id} listing={l} index={i} />
            ))}
          </div>
        ) : (
          <div className="empty" role="status">
            <History size={48} aria-hidden="true" />
            <h2>{t('activity.historyEmpty')}</h2>
            <p>{t('activity.historyEmptyDesc')}</p>
            <Link className="button primary" to="/listings">
              {t('activity.startSearching')}
            </Link>
          </div>
        )}
        {note && (
          <p key={note.at} role={note.error ? 'alert' : 'status'} className="toast">
            {note.text}
          </p>
        )}
      </section>
    </div>
  );
}

export function SavedSearchesPage() {
  const { t } = useTranslation();
  const session = useSession();
  const location = useLocation();
  useEffect(() => {
    document.title = `${t('activity.savedTitle')} | STU Marketplace`;
  }, [t]);
  const saved = useResource(
    useCallback(
      () => (session.status === 'authenticated' ? searches('SAVED') : Promise.resolve([] as SearchEntry[])),
      [session.status],
    ),
  );
  const [removed, setRemoved] = useState<Set<SearchEntry['id']>>(new Set());
  const [error, setError] = useState('');
  if (session.status === 'guest')
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  const items = (saved.data || []).filter(s => !removed.has(s.id));
  const remove = (entry: SearchEntry) =>
    removeSearch(entry)
      .then(() => setRemoved(r => new Set(r).add(entry.id)))
      .catch(cause => setError(errorText(cause)));
  return (
    <div className="container narrow activity-page">
      <section className="card">
        <Crumbs label={t('activity.savedTitle')} />
        <h1>
          {t('activity.savedTitle')}{' '}
          <small className="muted">
            ({items.length}/{LIMITS.SAVED})
          </small>
        </h1>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {saved.loading || session.status === 'loading' ? (
          <SkeletonGrid />
        ) : saved.error ? (
          <Feedback error={saved.error} retry={saved.retry} />
        ) : items.length ? (
          <ul className="saved-searches">
            {items.map(s => (
              <li key={s.id}>
                <Link to={`/listings?${s.query}`}>
                  <Search size={20} aria-hidden="true" />
                  <span>
                    <strong>{s.label}</strong>
                  </span>
                </Link>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t('activity.removeSaved', { label: s.label })}
                  onClick={() => void remove(s)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty" role="status">
            <Bookmark size={48} aria-hidden="true" />
            <h2>{t('activity.savedEmpty')}</h2>
            <p>{t('activity.savedEmptyDesc')}</p>
            <Link className="button primary" to="/listings">
              {t('activity.startSearching')}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
