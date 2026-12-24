import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { History, X } from 'lucide-react';
import { getData, type Listing, type Page } from '@/shared/api';
import { Feedback, SkeletonGrid } from '@/shared/ui';
import { useSession } from '@/features/session/Session';
import { useFavoriteSummary } from '@/features/favorites/Favorites';
import { ProductCard } from './components';
import { recommendListings } from './recommend';
import { removeSearch, searches, type SearchEntry } from './userActivity';

const STEP = 12;

/** Chip "tìm kiếm gần đây" dưới ô tìm kiếm ở hero. */
export function RecentSearches() {
  const { t } = useTranslation();
  const session = useSession();
  const [items, setItems] = useState<SearchEntry[]>([]);
  useEffect(() => {
    searches('RECENT')
      .then(setItems)
      .catch(cause => console.warn('Không tải được lịch sử tìm kiếm', cause));
  }, [session.status]);
  if (!items.length) return null;
  return (
    <div className="recent" aria-label={t('marketplace.recentSearches')}>
      {items.slice(0, 5).map(item => (
        <span className="recent-chip" key={item.id}>
          <Link to={`/listings?${item.query}`}>
            <History size={14} aria-hidden="true" />
            {item.label}
          </Link>
          <button
            type="button"
            aria-label={t('marketplace.removeRecent', { label: item.label })}
            onClick={() => {
              setItems(list => list.filter(x => x !== item));
              removeSearch(item).catch(cause => console.warn('Không xóa được lịch sử tìm kiếm', cause));
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </span>
      ))}
    </div>
  );
}

/** Bảng tin trang chủ: "Dành cho bạn" (gợi ý, thiếu thì bù tin mới nhất) và "Mới nhất"; mỗi lần "Xem thêm" thêm 12 tin. */
export function HomeFeed() {
  const { t } = useTranslation();
  const session = useSession();
  const favorites = useFavoriteSummary();
  const [tab, setTab] = useState<'for-you' | 'newest'>('for-you');
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  // Trạng thái phân trang để trong ref: hàng đợi gợi ý còn lại + trang "mới nhất" kế tiếp.
  const cursor = useRef({
    queue: [] as Listing[],
    page: 0,
    last: false,
    seen: new Set<number>(),
    signal: new AbortController().signal,
  });
  const favoriteIds = useRef(favorites.ids);
  favoriteIds.current = favorites.ids; // đọc lúc tải, không tải lại bảng tin mỗi lần bấm tim

  const more = useCallback(async () => {
    const c = cursor.current;
    const batch = c.queue.splice(0, STEP).filter(l => !c.seen.has(l.id));
    while (batch.length < STEP && !c.last) {
      const page = await getData<Page<Listing>>('/api/v1/listings', c.signal, {
        page: c.page,
        size: STEP,
        sortBy: 'createdAt',
        sortDir: 'DESC',
        status: 'PUBLISHED',
      });
      c.page++;
      c.last = page.last || !page.content.length;
      for (const l of page.content) if (!c.seen.has(l.id) && !batch.some(b => b.id === l.id)) batch.push(l);
    }
    batch.slice(0, STEP).forEach(l => c.seen.add(l.id));
    c.queue.unshift(...batch.slice(STEP));
    return { batch: batch.slice(0, STEP), more: c.queue.length > 0 || !c.last };
  }, []);

  const run = useCallback(
    (reset: boolean) => {
      setLoading(true);
      setError('');
      const signal = cursor.current.signal;
      more()
        .then(r => {
          if (signal.aborted) return;
          setItems(list => (reset ? r.batch : [...list, ...r.batch]));
          setHasMore(r.more);
        })
        .catch(cause => {
          if (!signal.aborted) setError(cause instanceof Error ? cause.message : String(cause));
        })
        .finally(() => {
          if (!signal.aborted) setLoading(false);
        });
    },
    [more],
  );

  useEffect(() => {
    const controller = new AbortController();
    cursor.current = { queue: [], page: 0, last: false, seen: new Set(), signal: controller.signal };
    setItems([]);
    setLoading(true);
    setError('');
    const queue =
      tab === 'for-you'
        ? recommendListings(controller.signal, session.user?.id, favoriteIds.current).catch(() => [] as Listing[])
        : Promise.resolve([]);
    queue.then(list => {
      if (controller.signal.aborted) return;
      cursor.current.queue = list;
      run(true);
    });
    return () => controller.abort();
  }, [tab, session.status, session.user?.id, run]);

  const tabs = [
    ['for-you', t('marketplace.forYou')],
    ['newest', t('marketplace.newestTab')],
  ] as const;
  return (
    <section className="card feed" aria-label={t('marketplace.feed')}>
      <div className="tabs" role="tablist" aria-label={t('marketplace.feed')}>
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`feed-${value}`}
            aria-selected={tab === value}
            aria-controls="feed-panel"
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div id="feed-panel" role="tabpanel" aria-labelledby={`feed-${tab}`} aria-busy={loading}>
        {items.length > 0 && (
          <div className="product-grid" data-count={items.length}>
            {items.map(listing => (
              <ProductCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
        {loading ? (
          <SkeletonGrid />
        ) : error ? (
          <Feedback error={error} retry={() => run(!items.length)} />
        ) : (
          !items.length && <Feedback />
        )}
        {hasMore && !loading && !error && (
          <div className="center">
            <button type="button" className="button wide" onClick={() => run(false)}>
              {t('marketplace.loadMore')}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
