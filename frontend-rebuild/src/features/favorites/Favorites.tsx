// Tin đã lưu: trạng thái dùng chung (Provider), nút lưu tin và trang danh sách.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Heart, ImageOff, LoaderCircle, RotateCcw } from 'lucide-react';
import { protectedApi, sessionGeneration, isCurrentSession } from '@/features/session/client';
import { SignInPrompt, useSession } from '@/features/session/Session';
import { type Envelope, type Listing, type Page, errorText, getData } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button } from '@/shared/ui';
import { ListingRow, Pagination } from '@/features/marketplace/components';
interface FavoriteState {
  saved?: boolean;
  busy?: boolean;
  error?: string;
}
interface FavoriteContext {
  entries: Record<number, FavoriteState>;
  load: (id: number, force?: boolean) => void;
  toggle: (id: number) => void;
  revision: number;
  reconcile: (ids: number[], origin: number, revision: number, complete: boolean) => void;
}
const Context = createContext<FavoriteContext>({
  entries: {},
  load: () => undefined,
  toggle: () => undefined,
  revision: 0,
  reconcile: () => undefined,
});
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const cache = useRef<Record<number, FavoriteState>>({});
  const generation = useRef(0);
  const revisionRef = useRef(0);
  const versions = useRef<Record<number, number>>({});
  const pending = useRef(new Set<number>());
  const [entries, setEntries] = useState<Record<number, FavoriteState>>({});
  const [revision, setRevision] = useState(0);
  useLayoutEffect(() => {
    generation.current++;
    cache.current = {};
    versions.current = {};
    pending.current.clear();
    setEntries({});
  }, [session.status, session.user?.id]);
  const update = useCallback((id: number, next: FavoriteState) => {
    cache.current = { ...cache.current, [id]: next };
    setEntries(cache.current);
  }, []);
  const load = useCallback(
    (id: number, force = false) => {
      if (session.status !== 'authenticated' || cache.current[id]?.busy || (!force && cache.current[id])) return;
      const current = generation.current;
      const origin = sessionGeneration();
      const version = versions.current[id] || 0;
      update(id, { saved: cache.current[id]?.saved, busy: true });
      protectedApi
        .get<Envelope<{ favorited: boolean }>>(`/api/v1/favorites/check/${id}`)
        .then(({ data }) => {
          if (!data.success) throw new Error(data.message);
          if (current === generation.current && isCurrentSession(origin) && version === (versions.current[id] || 0))
            update(id, { saved: data.data.favorited });
        })
        .catch(error => {
          if (current === generation.current && isCurrentSession(origin) && version === (versions.current[id] || 0))
            update(id, { error: errorText(error) });
        });
    },
    [session.status, update],
  );
  const toggle = useCallback(
    (id: number) => {
      if (session.status !== 'authenticated') return;
      const state = cache.current[id];
      if (state?.busy) return;
      // A failed write may already have reached the server: retry the check before another mutation.
      if (state?.saved === undefined || state.error) {
        load(id, true);
        return;
      }
      const current = generation.current;
      const origin = sessionGeneration();
      update(id, { ...state, busy: true });
      const request = state.saved
        ? protectedApi.delete<Envelope<null>>(`/api/v1/favorites/${id}`)
        : protectedApi.post<Envelope<unknown>>('/api/v1/favorites', { listingId: id });
      request
        .then(({ data }) => {
          if (!data.success) throw new Error(data.message);
          if (current === generation.current && isCurrentSession(origin)) {
            update(id, { saved: !state.saved });
            revisionRef.current++;
            setRevision(value => value + 1);
            localStorage.setItem(
              'stu:favorites-changed',
              JSON.stringify({ userId: session.user?.id, nonce: crypto.randomUUID() }),
            );
          }
        })
        .catch(error => {
          if (current === generation.current && isCurrentSession(origin)) update(id, { error: errorText(error) });
        });
    },
    [session.status, session.user?.id, load, update],
  );
  const reconcile = useCallback(
    (ids: number[], origin: number, snapshotRevision: number, complete: boolean) => {
      if (!isCurrentSession(origin) || revisionRef.current !== snapshotRevision) return;
      for (const id of ids) {
        versions.current[id] = (versions.current[id] || 0) + 1;
        update(id, { saved: true });
      }
      // Absence proves removal only when this response covers the entire collection.
      if (complete)
        for (const id of Object.keys(cache.current).map(Number))
          if (!ids.includes(id) && !cache.current[id]?.busy) {
            versions.current[id] = (versions.current[id] || 0) + 1;
            update(id, { saved: false });
          }
    },
    [update],
  );
  useEffect(() => {
    if (session.status !== 'authenticated') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const invalidate = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = undefined;
        for (const id of Object.keys(cache.current).map(Number)) {
          if (cache.current[id]?.busy) pending.current.add(id);
          else load(id, true);
        }
        revisionRef.current++;
        setRevision(value => value + 1);
      }, 100);
    };
    const storage = (event: StorageEvent) => {
      if (event.key !== 'stu:favorites-changed') return;
      try {
        if (JSON.parse(event.newValue || '{}').userId === session.user?.id) invalidate();
      } catch {
        /* Ignore malformed signals. */
      }
    };
    const visible = () => {
      if (document.visibilityState === 'visible') invalidate();
    };
    window.addEventListener('focus', invalidate);
    window.addEventListener('storage', storage);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', invalidate);
      window.removeEventListener('storage', storage);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [session.status, session.user?.id, load]);
  useEffect(() => {
    for (const id of pending.current)
      if (!entries[id]?.busy) {
        pending.current.delete(id);
        load(id, true);
      }
  }, [entries, load]);
  // Tổng số tin đã lưu (badge tim) và id các tin mới lưu gần đây (gợi ý "Dành cho bạn"); tải lại sau mỗi lần lưu/bỏ lưu.
  const [summary, setSummary] = useState<FavoriteSummary>({ count: 0, ids: [] });
  useEffect(() => {
    if (session.status !== 'authenticated') {
      setSummary({ count: 0, ids: [] });
      return;
    }
    let active = true;
    protectedApi
      .get<Envelope<Page<FavoriteRecord>>>('/api/v1/favorites/my-favorites', { params: { page: 0, size: 20 } })
      .then(({ data }) => {
        if (active && data.success)
          setSummary({ count: data.data.totalElements, ids: data.data.content.map(r => r.listingId) });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [session.status, session.user?.id, revision]);
  return (
    <Context.Provider value={{ entries, load, toggle, revision, reconcile }}>
      <SummaryContext.Provider value={summary}>{children}</SummaryContext.Provider>
    </Context.Provider>
  );
}
interface FavoriteSummary {
  count: number;
  ids: number[];
}
const SummaryContext = createContext<FavoriteSummary>({ count: 0, ids: [] });
export const useFavoriteSummary = () => useContext(SummaryContext);
export function FavoriteButton({ id, title, compact = false }: { id: number; title: string; compact?: boolean }) {
  const { t } = useTranslation();
  const session = useSession();
  const favorites = useContext(Context);
  const navigate = useNavigate();
  const location = useLocation();
  const state = favorites.entries[id];
  const [notice, setNotice] = useState('');
  const [pop, setPop] = useState(false);
  useEffect(() => {
    favorites.load(id);
  }, [favorites.load, id]);
  const label = state?.error
    ? t('favorites.retrySaveAria', { title })
    : state?.saved
      ? t('favorites.unsaveAria', { title })
      : t('favorites.saveAria', { title });
  const busy = session.status === 'loading' || !!state?.busy || (session.status === 'authenticated' && !state);
  return (
    <div className={compact ? 'favorite-compact' : 'favorite-control'}>
      <button
        type="button"
        className={`${compact ? 'save-button' : 'button favorite-button'}${pop && state?.saved ? ' pop' : ''}`}
        onAnimationEnd={() => setPop(false)}
        aria-label={label}
        aria-pressed={state?.error ? 'mixed' : !!state?.saved}
        aria-busy={busy}
        disabled={busy}
        onClick={() => {
          if (session.status === 'guest') {
            navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`);
            return;
          }
          if (session.status === 'error') {
            setNotice(t('favorites.sessionError'));
            session.retry();
            return;
          }
          setNotice('');
          setPop(!state?.saved);
          favorites.toggle(id);
        }}
        title={state?.error || (session.status === 'guest' ? t('favorites.signInToSave') : label)}
      >
        {busy ? (
          <LoaderCircle size={18} className="spin" aria-hidden="true" />
        ) : state?.error ? (
          <RotateCcw size={18} aria-hidden="true" />
        ) : (
          <Heart size={19} fill={state?.saved ? 'currentColor' : 'none'} aria-hidden="true" />
        )}
        {!compact && (
          <span>
            {busy
              ? t('favorites.checking')
              : state?.error
                ? t('favorites.recheck')
                : state?.saved
                  ? t('favorites.savedItem')
                  : t('favorites.saveItem')}
          </span>
        )}
      </button>
      {!compact && (state?.error || notice) && (
        <p className="field-error" role="alert">
          {state?.error || notice}
        </p>
      )}
      <span className="sr-only" role="status">
        {state?.error ? label : state?.saved ? `${title}: ${t('favorites.savedItem')}` : ''}
      </span>
    </div>
  );
}
interface FavoriteRecord {
  id: number;
  userId: number;
  listingId: number;
  createdAt: string;
}
interface SavedPage {
  page: Page<FavoriteRecord>;
  items: { record: FavoriteRecord; listing?: Listing; unavailable?: boolean }[];
}
export function FavoritesPage() {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = t('favorites.pageTitle');
  }, [t]);
  const session = useSession();
  if (session.status === 'loading')
    return (
      <div className="container r2-loading" role="status">
        {t('favorites.checkingSession')}
      </div>
    );
  if (session.status !== 'authenticated')
    return (
      <div className="container narrow saved-wrap">
        <section className="card saved-page">
          <h1>{t('favorites.heading')}</h1>
          <SignInPrompt returnTo="/favorites" />
        </section>
      </div>
    );
  return <SavedListings />;
}
function SavedListings() {
  const favorites = useContext(Context);
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get('page') || 0);
  const page = Number.isSafeInteger(raw) && raw >= 0 ? raw : 0;
  const load = useCallback(
    async (signal: AbortSignal): Promise<SavedPage> => {
      const origin = sessionGeneration();
      const snapshotRevision = favorites.revision;
      const { data } = await protectedApi.get<Envelope<Page<FavoriteRecord>>>('/api/v1/favorites/my-favorites', {
        params: { page, size: 12 },
        signal,
      });
      if (!data.success) throw new Error(data.message);
      favorites.reconcile(
        data.data.content.map(record => record.listingId),
        origin,
        snapshotRevision,
        data.data.page === 0 && data.data.last && data.data.totalElements === data.data.content.length,
      );
      const items = await Promise.all(
        data.data.content.map(async record => {
          try {
            return { record, listing: await getData<Listing>(`/api/v1/listings/${record.listingId}`, signal) };
          } catch {
            return { record, unavailable: true };
          }
        }),
      );
      return { page: data.data, items };
    },
    [page, favorites.revision, favorites.reconcile],
  );
  const { t } = useTranslation();
  const resource = useResource(load);
  const data = resource.data;
  return (
    <div className="container narrow saved-wrap">
      <section className="card saved-page">
        <nav className="breadcrumb" aria-label={t('common.breadcrumb')}>
          <Link to="/">{t('common.home')}</Link>
          <span aria-hidden="true">/</span>
          <span>{t('favorites.heading')}</span>
        </nav>
        <h1>
          {t('favorites.heading')}{' '}
          {data && data.page.totalElements > 0 && (
            <small className="muted" role="status">
              ({data.page.totalElements})
            </small>
          )}
        </h1>
        {resource.loading ? (
          <p className="r2-loading" role="status">
            {t('favorites.loading')}
          </p>
        ) : resource.error ? (
          <div role="alert" className="r2-feedback">
            <h2>{t('favorites.loadError')}</h2>
            <p>{resource.error}</p>
            <Button onClick={resource.retry}>{t('common.retry')}</Button>
          </div>
        ) : data?.items.length ? (
          <>
            <div className="results list row-list">
              {data.items.map(({ record, listing }, i) => {
                const id = record.listingId;
                const style = { '--i': i % 12 } as CSSProperties;
                if (!listing)
                  return (
                    <article className="row" key={record.id} style={style}>
                      <div className="r-media">
                        <span className="r-ph">
                          <ImageOff aria-hidden="true" />
                        </span>
                      </div>
                      <div className="r-body">
                        <h2 className="p-title">{t('favorites.unavailableTitle', { id })}</h2>
                        <p className="p-cond">{t('favorites.unavailableDesc')}</p>
                      </div>
                      <div className="r-actions">
                        <Button className="sm" onClick={resource.retry}>
                          {t('favorites.reloadInfo')}
                        </Button>
                        <FavoriteButton id={id} title={`${t('listing.itemLabel')} #${id}`} compact />
                      </div>
                    </article>
                  );
                return <ListingRow key={record.id} listing={listing} index={i} />;
              })}
            </div>
            <Pagination
              page={data.page.page}
              totalPages={data.page.totalPages}
              update={value => setParams(value ? { page: String(value) } : {})}
            />
          </>
        ) : (
          <div className="empty" role="status">
            <Heart size={48} aria-hidden="true" />
            <h2>{t('favorites.emptyTitle')}</h2>
            <p>{t('favorites.emptyDesc')}</p>
            <Link className="button primary" to="/">
              {t('favorites.startSearching')}
            </Link>
            {page > 0 && <Button onClick={() => setParams({})}>{t('favorites.firstPage')}</Button>}
          </div>
        )}
      </section>
    </div>
  );
}
