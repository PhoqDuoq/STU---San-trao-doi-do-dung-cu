// Các khối giao diện của trang chủ và trang danh sách: banner, ô tìm kiếm, danh mục, thẻ tin, bộ lọc, phân trang.
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Armchair,
  BookOpen,
  Camera,
  ChevronDown,
  Clock,
  MessageCircle,
  Star,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Grid2X2,
  ImageOff,
  Laptop,
  Menu,
  Package,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Category, Listing, Page } from '@/shared/api';
import { getData, isDisplayableImageUrl, money } from '@/shared/api';
import { timeAgo } from '@/features/listings/useSellerActivity';
import { Button, Modal } from '@/shared/ui';
import { useTranslation } from 'react-i18next';
import { translateCategoryName } from '@/shared/i18n';
import type { Filters } from './query';
import { rememberKeyword } from './userActivity';
import { FavoriteButton } from '@/features/favorites/Favorites';

export function categoryIcon(name: string) {
  const text = name.toLocaleLowerCase('vi');
  if (/sách|giáo trình|học tập/.test(text)) return BookOpen;
  if (/laptop|máy tính|điện|công nghệ/.test(text)) return Laptop;
  if (/thí nghiệm|kỹ thuật/.test(text)) return FlaskConical;
  if (/trọ|nội thất|gia dụng/.test(text)) return Armchair;
  return Package;
}
const CATEGORY_IMAGES: [RegExp, string][] = [
  [/điện thoại|máy tính bảng/, 'dienthoai'],
  [/sách|giáo trình|tài liệu/, 'sach'],
  [/laptop|máy tính|công nghệ|điện tử/, 'laptop'],
  [/học tập/, 'hoctap'],
  [/kỹ thuật/, 'kythuat'],
  [/thí nghiệm/, 'thinghiem'],
  [/phòng trọ|sinh hoạt|gia dụng/, 'phongtro'],
  [/nội thất/, 'noithat'],
  [/tai nghe|loa|âm thanh/, 'amthanh'],
  [/thời trang|quần áo/, 'thoitrang'],
  [/xe đạp|xe điện/, 'xe'],
  [/thể thao/, 'thethao'],
  [/^khác$/, 'khac'],
];
export function categoryImage(name: string) {
  const text = name.trim().toLocaleLowerCase('vi');
  const slug = CATEGORY_IMAGES.find(([re]) => re.test(text))?.[1];
  return slug ? `/cats/${slug}.jpg` : null;
}
const HERO_POSITIONS = ['', '30% 24%', '', '55% 62%', '30% 70%', '50% 51%']; // giữ mặt người trong khung ở ảnh 2, 4, 5, 6
export function HomeHero({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const count = HERO_POSITIONS.length;
  const [slide, setSlide] = useState(0); // slide === count là bản sao ảnh đầu, để vòng lặp không giật ngược
  const [instant, setInstant] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setSlide(s => Math.min(s + 1, count));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [paused, count]);
  useEffect(() => {
    if (!instant) return;
    const id = window.setTimeout(() => setInstant(false), 50);
    return () => window.clearTimeout(id);
  }, [instant]);
  return (
    <section className="home-hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="hero-bg" aria-hidden="true">
        <div
          className="hero-track"
          style={{ transform: `translateX(-${slide * 100}%)`, transition: instant ? 'none' : undefined }}
          onTransitionEnd={() => {
            if (slide === count) {
              setInstant(true);
              setSlide(0);
            }
          }}
        >
          {[...HERO_POSITIONS, HERO_POSITIONS[0]].map((pos, i) => (
            <img
              key={i}
              src={`/hero/${(i % count) + 1}.jpg`}
              alt=""
              style={pos ? { objectPosition: pos } : undefined}
            />
          ))}
        </div>
      </div>
      <div className="hero-dots" role="group" aria-label={t('marketplace.heroSlides')}>
        {HERO_POSITIONS.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={t('marketplace.heroSlide', { index: i + 1 })}
            aria-current={slide % count === i}
            onClick={() => setSlide(i)}
          />
        ))}
      </div>
      <h1>{t('marketplace.heroHeading')}</h1>
      <p>{t('marketplace.heroDesc')}</p>
      <div className="hero-search-wrap">
        <SearchBox keyword="" />
      </div>
      {children}
    </section>
  );
}
export function SearchBox({ keyword = '', compact = false }: { keyword?: string; compact?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState(keyword);
  const navigate = useNavigate();
  const id = useId();
  useEffect(() => setText(keyword), [keyword]);
  return (
    <form
      role="search"
      className={`search-box ${compact ? 'compact' : ''}`}
      onSubmit={e => {
        e.preventDefault();
        rememberKeyword(text);
        navigate(`/listings?${new URLSearchParams(text.trim() ? { keyword: text.trim() } : {})}`);
      }}
    >
      <Search className="search-icon" aria-hidden="true" />
      <label className="sr-only" htmlFor={id}>
        {t('marketplace.searchLabel')}
      </label>
      <input
        id={id}
        type="search"
        maxLength={200}
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={t('marketplace.searchPlaceholder')}
        autoComplete="off"
      />
      {text && (
        <button
          className="icon-button clear-search"
          type="button"
          aria-label={t('marketplace.clearKeyword')}
          onClick={() => setText('')}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
      <Button className="primary" type="submit" aria-label={t('common.search')}>
        <Search size={18} aria-hidden="true" />
        <span>{t('common.search')}</span>
      </Button>
    </form>
  );
}
export function CategoryRail({ categories, current = '' }: { categories: Category[]; current?: string }) {
  const { t } = useTranslation();
  const rail = useRef<HTMLElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const sync = () => {
    const r = rail.current;
    if (r) setEdge({ start: r.scrollLeft < 4, end: r.scrollLeft + r.clientWidth > r.scrollWidth - 4 });
  };
  useEffect(sync, [categories]);
  const scroll = (dir: number) =>
    rail.current?.scrollBy?.({ left: dir * rail.current.clientWidth * 0.8, behavior: 'smooth' });
  const roots = categories.filter(
    c => c.isActive && (!c.parentId || !categories.some(parent => parent.id === c.parentId)),
  );
  return (
    <div className="rail-wrap">
      {!edge.start && (
        <button
          type="button"
          className="rail-nav prev"
          aria-label={t('marketplace.prevCategories')}
          onClick={() => scroll(-1)}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
      )}
      <nav className="cat-rail" ref={rail} onScroll={sync} aria-label={t('common.category')}>
        <Link className={!current ? 'selected' : ''} aria-current={!current ? 'page' : undefined} to="/listings">
          <span className="cat-pic tone-1">
            <Grid2X2 aria-hidden="true" />
          </span>
          <span>{t('nav.footerAllItems')}</span>
        </Link>
        {roots.map((category, i) => {
          const Icon = categoryIcon(category.name);
          const image = categoryImage(category.name);
          return (
            <Link
              key={category.id}
              className={String(category.id) === current ? 'selected' : ''}
              aria-current={String(category.id) === current ? 'page' : undefined}
              to={`/listings?categoryId=${category.id}`}
            >
              <span className={`cat-pic tone-${i % 4}`}>
                <Icon aria-hidden="true" />
                {image && (
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    onError={e => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                )}
              </span>
              <span>{translateCategoryName(category.name, t)}</span>
            </Link>
          );
        })}
      </nav>
      {!edge.end && (
        <button
          type="button"
          className="rail-nav next"
          aria-label={t('marketplace.nextCategories')}
          onClick={() => scroll(1)}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
export function CategoryMenu({ categories }: { categories: Category[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const roots = categories.filter(c => c.isActive && (!c.parentId || !categories.some(p => p.id === c.parentId)));
  // Danh mục đang rê chuột/focus: cột phải hiện danh mục con của nó (điện thoại xếp dọc, xem styles.css).
  const [hovered, setHovered] = useState<number>();
  const active = hovered ?? roots[0]?.id;
  return (
    <div
      className="category-menu"
      ref={wrapper}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        className="icon-btn"
        ref={trigger}
        aria-expanded={open}
        aria-controls={id}
        aria-label={t('common.category')}
        onClick={() => setOpen(!open)}
      >
        <Menu size={20} aria-hidden="true" />
      </button>
      {open && (
        <nav className="category-popover" id={id} aria-label={t('marketplace.allCategories')}>
          <p className="category-title">{t('common.category')}</p>
          <Link to="/listings" onClick={() => setOpen(false)}>
            {t('nav.footerAllItems')}
          </Link>
          {roots.map(c => {
            const Icon = categoryIcon(c.name);
            const children = categories.filter(child => child.parentId === c.id && child.isActive);
            return (
              <div
                className={`category-family${c.id === active ? ' active' : ''}`}
                key={c.id}
                onMouseEnter={() => setHovered(c.id)}
                onFocus={() => setHovered(c.id)}
              >
                <Link to={`/listings?categoryId=${c.id}`} onClick={() => setOpen(false)}>
                  <Icon size={20} aria-hidden="true" />
                  {translateCategoryName(c.name, t)}
                  {children.length > 0 && <ChevronRight size={16} aria-hidden="true" />}
                </Link>
                <div className="category-children">
                  {children.map(child => (
                    <Link key={child.id} to={`/listings?categoryId=${child.id}`} onClick={() => setOpen(false)}>
                      {translateCategoryName(child.name, t)}
                    </Link>
                  ))}
                  {children.length === 0 && <p>{t('marketplace.noSubcategories')}</p>}
                </div>
              </div>
            );
          })}
          {roots.length === 0 && <p>{t('marketplace.categoriesLoading')}</p>}
        </nav>
      )}
    </div>
  );
}
export function ProductCard({ listing }: { listing: Listing }) {
  const { t, i18n } = useTranslation();
  const date = listing.publishedAt || listing.createdAt;
  const photos = listing.images?.filter(img => isDisplayableImageUrl(img.storageKey)).length || 0;
  const coverImage =
    listing.images?.find(img => isDisplayableImageUrl(img.storageKey)) ||
    (isDisplayableImageUrl(listing.images?.[0]?.storageKey) ? listing.images[0] : null);
  const conditionKey: Record<string, string> = {
    NEW: 'common.conditionNew',
    LIKE_NEW: 'common.conditionLikeNew',
    USED: 'common.conditionUsed',
  };

  return (
    <article className="product-card" data-testid="product-card">
      <div className="product-media">
        <Link to={`/listings/${listing.id}`} tabIndex={-1} aria-hidden="true">
          {coverImage ? (
            <div className="product-cover-image">
              <img src={coverImage.storageKey} alt={listing.title} loading="lazy" />
            </div>
          ) : (
            <div className="image-placeholder">
              <span className="placeholder-frame">
                <ImageOff size={30} strokeWidth={1.4} aria-hidden="true" />
              </span>
              <span>{t('marketplace.noImage')}</span>
            </div>
          )}
        </Link>
        {listing.boosted ? (
          <span className="badge-time">{t('marketplace.boosted')}</span>
        ) : (
          <time className="badge-time" dateTime={date}>
            {timeAgo(date, i18n.language || 'vi')}
          </time>
        )}
        {photos > 0 && (
          <span className="badge-count" aria-label={t('marketplace.photoCount', { count: photos })}>
            <Camera size={12} aria-hidden="true" />
            {photos}
          </span>
        )}
        <FavoriteButton id={listing.id} title={listing.title} compact />
      </div>
      <div className="product-copy">
        <Link className="product-title" title={listing.title} to={`/listings/${listing.id}`}>
          {listing.title}
        </Link>
        <p className="p-cond">
          {t(conditionKey[listing.itemCondition] || 'common.conditionUnknown')}
          {listing.itemCondition !== 'NEW' &&
            listing.conditionPercent != null &&
            ` · ${t('marketplace.conditionLeft', { percent: listing.conditionPercent })}`}
        </p>
        <strong className="product-price">{money(listing.price)}</strong>
      </div>
    </article>
  );
}
/** Dòng tin kiểu .row của demo (Tin đã lưu, Lịch sử xem tin): ảnh, thông tin, nút Chat + tim. */
export function ListingRow({ listing, index = 0 }: { listing: Listing; index?: number }) {
  const { t, i18n } = useTranslation();
  const photos = listing.images?.filter(img => isDisplayableImageUrl(img.storageKey)) || [];
  const date = listing.publishedAt || listing.createdAt;
  const conditionKey: Record<string, string> = {
    NEW: 'common.conditionNew',
    LIKE_NEW: 'common.conditionLikeNew',
    USED: 'common.conditionUsed',
  };
  const to = `/listings/${listing.id}`;
  return (
    <article className="row" style={{ '--i': index % 12 } as CSSProperties}>
      <Link className="r-media" to={to} aria-label={t('favorites.viewAria', { title: listing.title })}>
        {photos[0] ? (
          <img src={photos[0].storageKey} alt="" loading="lazy" />
        ) : (
          <span className="r-ph">
            <ImageOff aria-hidden="true" />
          </span>
        )}
        {photos.length > 0 && (
          <span className="badge-count" aria-hidden="true">
            {photos.length} <Camera size={12} />
          </span>
        )}
        {listing.boosted && <span className="badge-time">{t('marketplace.boosted')}</span>}
      </Link>
      <div className="r-body">
        <h2 className="p-title">
          <Link to={to}>{listing.title}</Link>
        </h2>
        <p className="p-cond">
          {t(conditionKey[listing.itemCondition] || 'common.conditionUnknown')}
          {listing.itemCondition !== 'NEW' &&
            listing.conditionPercent != null &&
            ` · ${t('marketplace.conditionLeft', { percent: listing.conditionPercent })}`}
          {listing.category && ` · ${translateCategoryName(listing.category.name, t)}`}
        </p>
        <strong className="p-price">{money(listing.price)}</strong>
        <p className="p-cond p-time">
          <Clock size={12} aria-hidden="true" />
          <time dateTime={date}>{timeAgo(date, i18n.language || 'vi')}</time>
        </p>
        <SellerLine id={listing.sellerId} />
      </div>
      <div className="r-actions">
        <Link className="button sm" to={to}>
          <MessageCircle size={16} aria-hidden="true" />
          {t('favorites.chat')}
        </Link>
        <FavoriteButton id={listing.id} title={listing.title} compact />
      </div>
    </article>
  );
}
type SellerSummary = { name: string; rating: number | null; sold: number | null };
// Nhiều dòng thường cùng người bán: mỗi người bán chỉ gọi API một lần. shortcut: cache sống tới khi tải lại trang, đủ cho dữ liệu công khai ít đổi.
const sellerCache = new Map<number, Promise<SellerSummary>>();
export function loadSeller(id: number): Promise<SellerSummary> {
  let hit = sellerCache.get(id);
  if (!hit) {
    hit = Promise.all([
      getData<{ fullName: string }>(`/api/v1/users/${id}/public`),
      getData<{ averageRating: number | null; totalReviews: number }>(`/api/v1/reviews/user/${id}/summary`).catch(
        () => null,
      ),
      getData<Page<Listing>>('/api/v1/listings', undefined, { sellerId: id, status: 'SOLD', page: 0, size: 1 }).catch(
        () => null,
      ),
    ]).then(([person, review, sold]) => ({
      name: person.fullName,
      rating: review?.totalReviews ? review.averageRating : null,
      sold: sold ? sold.totalElements : null,
    }));
    hit.catch(() => sellerCache.delete(id)); // lỗi thì lần sau thử lại
    sellerCache.set(id, hit);
  }
  return hit;
}
function SellerLine({ id }: { id: number }) {
  const { t } = useTranslation();
  const [seller, setSeller] = useState<SellerSummary | null>(null);
  useEffect(() => {
    let live = true;
    loadSeller(id)
      .then(s => {
        if (live) setSeller(s);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [id]);
  if (!seller?.name) return null;
  return (
    <p className="r-seller">
      <span className="avatar xs" aria-hidden="true">
        {seller.name.trim().charAt(0).toUpperCase()}
      </span>
      {seller.name}
      {seller.rating != null && (
        <span className="rate" aria-label={t('marketplace.ratingAria', { rating: seller.rating.toFixed(1) })}>
          {Number(seller.rating.toFixed(1))} <Star size={12} aria-hidden="true" />
        </span>
      )}
      {seller.sold != null && <span>· {t('marketplace.soldCount', { count: seller.sold })}</span>}
    </p>
  );
}
export function FilterControls({
  filters,
  categories,
  update,
}: {
  filters: Filters;
  categories: Category[];
  update: (value: Partial<Filters>) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState('');
  const errorId = useId();
  const count = [filters.categoryId, filters.minPrice || filters.maxPrice, filters.condition].filter(Boolean).length;
  const conditionKey: Record<string, string> = {
    NEW: 'common.conditionNew',
    LIKE_NEW: 'common.conditionLikeNew',
    USED: 'common.conditionUsed',
  };
  return (
    <div className="filter-group">
      <Modal
        title={t('marketplace.filterTitle')}
        open={open}
        onOpenChange={value => {
          setOpen(value);
          if (value) {
            setDraft(filters);
            setError('');
          }
        }}
        trigger={
          <button type="button" className="chip dark" aria-label={t('marketplace.filters')}>
            <SlidersHorizontal size={16} aria-hidden="true" />
            {t('marketplace.filterShort')}
            {count > 0 ? ` (${count})` : ''}
          </button>
        }
      >
        <form
          className="filter-form"
          onSubmit={e => {
            e.preventDefault();
            if (draft.minPrice && draft.maxPrice && Number(draft.minPrice) > Number(draft.maxPrice)) {
              setError(t('marketplace.priceRangeError'));
              return;
            }
            update({
              categoryId: draft.categoryId,
              minPrice: draft.minPrice,
              maxPrice: draft.maxPrice,
              condition: draft.condition,
              page: 0,
            });
            setOpen(false);
          }}
        >
          <label>
            {t('common.category')}
            <select value={draft.categoryId} onChange={e => setDraft({ ...draft, categoryId: e.target.value })}>
              <option value="">{t('marketplace.allCategories')}</option>
              {categories
                .filter(c => c.isActive)
                .map(c => (
                  <option key={c.id} value={c.id}>
                    {c.parentId ? '— ' : ''}
                    {translateCategoryName(c.name, t)}
                  </option>
                ))}
            </select>
          </label>
          <fieldset>
            <legend>{t('marketplace.priceRange')}</legend>
            <div className="price-fields">
              <label>
                {t('marketplace.minPrice')}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={draft.minPrice}
                  aria-invalid={!!error}
                  aria-describedby={error ? errorId : undefined}
                  onChange={e => {
                    setError('');
                    setDraft({ ...draft, minPrice: e.target.value });
                  }}
                />
              </label>
              <label>
                {t('marketplace.maxPrice')}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={draft.maxPrice}
                  aria-invalid={!!error}
                  aria-describedby={error ? errorId : undefined}
                  onChange={e => {
                    setError('');
                    setDraft({ ...draft, maxPrice: e.target.value });
                  }}
                />
              </label>
            </div>
            {error && (
              <p id={errorId} className="field-error" role="alert">
                {error}
              </p>
            )}
          </fieldset>
          <fieldset>
            <legend>{t('common.condition')}</legend>
            <div className="condition-options">
              {(['', 'NEW', 'LIKE_NEW', 'USED'] as const).map(c => (
                <label key={c || 'all'}>
                  <input
                    type="radio"
                    name="condition"
                    checked={draft.condition === c}
                    onChange={() => setDraft({ ...draft, condition: c })}
                  />
                  {c ? t(conditionKey[c]) : t('common.all')}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="dialog-actions">
            <Button
              type="button"
              onClick={() => {
                setError('');
                setDraft({ ...draft, categoryId: '', minPrice: '', maxPrice: '', condition: '' });
              }}
            >
              {t('common.reset')}
            </Button>
            <Button type="submit" className="primary">
              {t('marketplace.applyFilters')}
            </Button>
          </div>
        </form>
      </Modal>
      <ChipDrops filters={filters} categories={categories} update={update} />
    </div>
  );
}
export function Pagination({
  page,
  totalPages,
  update,
}: {
  page: number;
  totalPages: number;
  update: (page: number) => void;
}) {
  const { t } = useTranslation();
  if (totalPages <= 1 && page === 0) return null;
  return (
    <nav aria-label={t('marketplace.pagination')} className="pagination">
      <Button disabled={page === 0} onClick={() => update(page - 1)}>
        {t('common.previousPage')}
      </Button>
      <span aria-live="polite">{t('common.pageOf', { page: page + 1, total: Math.max(totalPages, 1) })}</span>
      <Button disabled={page + 1 >= totalPages} onClick={() => update(page + 1)}>
        {t('common.nextPage')}
      </Button>
    </nav>
  );
}
const QUICK_PRICES: [string, string, string][] = [
  ['', '100000', 'marketplace.priceUnder100k'],
  ['100000', '500000', 'marketplace.price100k500k'],
  ['500000', '2000000', 'marketplace.price500k2m'],
  ['2000000', '', 'marketplace.priceOver2m'],
];
const CONDITION_KEYS: Record<string, string> = {
  NEW: 'common.conditionNew',
  LIKE_NEW: 'common.conditionLikeNew',
  USED: 'common.conditionUsed',
};
/** Chip có popover; đóng khi bấm ra ngoài hoặc Esc (trả focus về chip). */
function ChipDrop({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div className="rel" ref={wrapper}>
      <button
        ref={trigger}
        type="button"
        className={`chip ${value ? 'on' : ''}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <span>{value || label}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="popover drop" id={id} role="group" aria-label={label}>
          {children(() => {
            setOpen(false);
            trigger.current?.focus();
          })}
        </div>
      )}
    </div>
  );
}
function PriceDrop({
  filters,
  update,
  close,
}: {
  filters: Filters;
  update: (value: Partial<Filters>) => void;
  close: () => void;
}) {
  const { t } = useTranslation();
  const [min, setMin] = useState(filters.minPrice);
  const [max, setMax] = useState(filters.maxPrice);
  const [error, setError] = useState('');
  const errorId = useId();
  const apply = (minPrice: string, maxPrice: string) => {
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setError(t('marketplace.priceRangeError'));
      return;
    }
    update({ minPrice, maxPrice, page: 0 });
    close();
  };
  const field = (label: string, value: string, set: (v: string) => void) => (
    <label>
      {label}
      <input
        type="number"
        min="0"
        inputMode="numeric"
        value={value}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        onChange={e => {
          setError('');
          set(e.target.value);
        }}
      />
    </label>
  );
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        apply(min, max);
      }}
    >
      <div className="price-row">
        {field(t('marketplace.minPrice'), min, setMin)}
        {field(t('marketplace.maxPrice'), max, setMax)}
      </div>
      <div className="quick-prices">
        {QUICK_PRICES.map(([lo, hi, key]) => (
          <button
            key={key}
            type="button"
            className="pill"
            aria-pressed={filters.minPrice === lo && filters.maxPrice === hi}
            onClick={() => apply(lo, hi)}
          >
            {t(key)}
          </button>
        ))}
      </div>
      {error && (
        <p id={errorId} className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="pop-actions">
        <Button type="button" onClick={() => apply('', '')}>
          {t('common.reset')}
        </Button>
        <Button type="submit" className="primary">
          {t('common.apply')}
        </Button>
      </div>
    </form>
  );
}
function ChipDrops({
  filters,
  categories,
  update,
}: {
  filters: Filters;
  categories: Category[];
  update: (value: Partial<Filters>) => void;
}) {
  const { t } = useTranslation();
  const name = useId();
  const category = categories.find(c => String(c.id) === filters.categoryId);
  const priceText =
    filters.minPrice || filters.maxPrice
      ? `${filters.minPrice ? money(Number(filters.minPrice)) : '0'} – ${filters.maxPrice ? money(Number(filters.maxPrice)) : t('common.noLimit')}`
      : '';
  const radios = (
    group: string,
    options: [string, string][],
    current: string,
    pick: (v: string) => void,
    close: () => void,
  ) => (
    <div className="radio-list">
      {options.map(([value, label]) => (
        <label key={value || 'all'}>
          <input
            type="radio"
            name={`${name}-${group}`}
            checked={current === value}
            onChange={() => {
              pick(value);
              close();
            }}
          />
          {label}
        </label>
      ))}
    </div>
  );
  const any = filters.categoryId || filters.condition || filters.minPrice || filters.maxPrice;
  return (
    <>
      <ChipDrop label={t('common.category')} value={category ? translateCategoryName(category.name, t) : ''}>
        {close =>
          radios(
            'category',
            [
              ['', t('marketplace.allCategories')],
              ...categories
                .filter(c => c.isActive)
                .map(c => [String(c.id), translateCategoryName(c.name, t)] as [string, string]),
            ],
            filters.categoryId,
            v => update({ categoryId: v, page: 0 }),
            close,
          )
        }
      </ChipDrop>
      <ChipDrop label={t('marketplace.priceShort')} value={priceText}>
        {close => <PriceDrop filters={filters} update={update} close={close} />}
      </ChipDrop>
      <ChipDrop label={t('common.condition')} value={filters.condition ? t(CONDITION_KEYS[filters.condition]) : ''}>
        {close =>
          radios(
            'condition',
            [['', t('common.all')], ...Object.entries(CONDITION_KEYS).map(([v, k]) => [v, t(k)] as [string, string])],
            filters.condition,
            v => update({ condition: v as Filters['condition'], page: 0 }),
            close,
          )
        }
      </ChipDrop>
      {any && (
        <button
          type="button"
          className="link-btn"
          onClick={() => update({ categoryId: '', condition: '', minPrice: '', maxPrice: '', page: 0 })}
        >
          {t('marketplace.clearFiltersShort')}
        </button>
      )}
    </>
  );
}
/** Hàng nút nhanh lọc tình trạng dưới thanh lọc. */
export function ConditionPills({ filters, update }: { filters: Filters; update: (value: Partial<Filters>) => void }) {
  const { t } = useTranslation();
  return (
    <div className="cond-pills" role="group" aria-label={t('common.condition')}>
      <span>{t('common.condition')}:</span>
      {(['', 'NEW', 'LIKE_NEW', 'USED'] as const).map(c => (
        <button
          key={c || 'all'}
          type="button"
          className="pill"
          aria-pressed={filters.condition === c}
          onClick={() => update({ condition: c, page: 0 })}
        >
          {c ? t(CONDITION_KEYS[c]) : t('common.all')}
        </button>
      ))}
    </div>
  );
}
