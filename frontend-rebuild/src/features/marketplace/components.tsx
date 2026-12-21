import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Armchair, BookOpen, ChevronDown, ChevronLeft, ChevronRight, FlaskConical, Grid2X2, ImageOff, Laptop, Menu, Package, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category, Listing } from '@/shared/api';
import { conditionLabels, displayDate, isDisplayableImageUrl, money } from '@/shared/api';
import { Button, Modal } from '@/shared/ui';
import { useTranslation } from 'react-i18next';
import { translateCategoryName } from '@/shared/i18n';
import { writeFilters, type Filters } from './query';
import { FavoriteButton } from '@/features/favorites/Favorites';

export function categoryIcon(name: string) {
  const text = name.toLocaleLowerCase('vi');
  if (/sách|giáo trình|học tập/.test(text)) return BookOpen;
  if (/laptop|máy tính|điện|công nghệ/.test(text)) return Laptop;
  if (/thí nghiệm|kỹ thuật/.test(text)) return FlaskConical;
  if (/trọ|nội thất|gia dụng/.test(text)) return Armchair;
  return Package;
}
const CATEGORY_IMAGES: [RegExp, string][] = [[/điện thoại|máy tính bảng/, 'dienthoai'], [/sách|giáo trình|tài liệu/, 'sach'], [/laptop|máy tính|công nghệ|điện tử/, 'laptop'], [/học tập/, 'hoctap'], [/kỹ thuật/, 'kythuat'], [/thí nghiệm/, 'thinghiem'], [/phòng trọ|sinh hoạt|gia dụng/, 'phongtro'], [/nội thất/, 'noithat'], [/tai nghe|loa|âm thanh/, 'amthanh'], [/thời trang|quần áo/, 'thoitrang'], [/xe đạp|xe điện/, 'xe'], [/thể thao/, 'thethao'], [/^khác$/, 'khac']];
export function categoryImage(name: string) {
  const text = name.trim().toLocaleLowerCase('vi');
  const slug = CATEGORY_IMAGES.find(([re]) => re.test(text))?.[1];
  return slug ? `/cats/${slug}.jpg` : null;
}
const HERO_POSITIONS = ['', '30% 24%', '', '55% 62%', '30% 70%', '50% 51%']; // giữ mặt người trong khung ở ảnh 2, 4, 5, 6
export function HomeHero() {
  const { t } = useTranslation();
  const count = HERO_POSITIONS.length;
  const [slide, setSlide] = useState(0); // slide === count là bản sao ảnh đầu, để vòng lặp không giật ngược
  const [instant, setInstant] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => { if (!document.hidden) setSlide(s => Math.min(s + 1, count)); }, 5000);
    return () => window.clearInterval(timer);
  }, [paused, count]);
  useEffect(() => { if (!instant) return; const id = window.setTimeout(() => setInstant(false), 50); return () => window.clearTimeout(id); }, [instant]);
  return <section className="home-hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
    <div className="hero-bg" aria-hidden="true"><div className="hero-track" style={{ transform: `translateX(-${slide * 100}%)`, transition: instant ? 'none' : undefined }} onTransitionEnd={() => { if (slide === count) { setInstant(true); setSlide(0); } }}>
      {[...HERO_POSITIONS, HERO_POSITIONS[0]].map((pos, i) => <img key={i} src={`/hero/${(i % count) + 1}.jpg`} alt="" style={pos ? { objectPosition: pos } : undefined}/>)}
    </div></div>
    <div className="hero-dots" role="group" aria-label={t('marketplace.heroSlides')}>{HERO_POSITIONS.map((_, i) => <button key={i} type="button" aria-label={t('marketplace.heroSlide', { index: i + 1 })} aria-current={slide % count === i} onClick={() => setSlide(i)}/>)}</div>
    <h1>{t('marketplace.heroHeading')}</h1>
    <p>{t('marketplace.heroDesc')}</p>
    <div className="hero-search-wrap"><SearchBox keyword=""/></div>
  </section>;
}
export function SearchBox({ keyword = '', compact = false }: { keyword?: string; compact?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState(keyword); const navigate = useNavigate(); const id = useId();
  useEffect(() => setText(keyword), [keyword]);
  return <form role="search" className={`search-box ${compact ? 'compact' : ''}`} onSubmit={e => { e.preventDefault(); navigate(`/listings?${new URLSearchParams(text.trim() ? { keyword: text.trim() } : {})}`); }}>
    <Search className="search-icon" aria-hidden="true"/><label className="sr-only" htmlFor={id}>{t('marketplace.searchLabel')}</label>
    <input id={id} type="search" maxLength={200} value={text} onChange={e => setText(e.target.value)} placeholder={t('marketplace.searchPlaceholder')} autoComplete="off"/>
    {text && <button className="icon-button clear-search" type="button" aria-label={t('marketplace.clearKeyword')} onClick={() => setText('')}><X size={18} aria-hidden="true"/></button>}
    <Button className="primary" type="submit" aria-label={t('common.search')}><Search size={18} aria-hidden="true"/><span>{t('common.search')}</span></Button>
  </form>;
}
export function CategoryRail({ categories, current = '' }: { categories: Category[]; current?: string }) {
  const { t } = useTranslation();
  const rail = useRef<HTMLElement>(null); const [edge, setEdge] = useState({ start: true, end: true });
  const sync = () => { const r = rail.current; if (r) setEdge({ start: r.scrollLeft < 4, end: r.scrollLeft + r.clientWidth > r.scrollWidth - 4 }); };
  useEffect(sync, [categories]);
  const scroll = (dir: number) => rail.current?.scrollBy?.({ left: dir * rail.current.clientWidth * 0.8, behavior: 'smooth' });
  const roots = categories.filter(c => c.isActive && (!c.parentId || !categories.some(parent => parent.id === c.parentId)));
  return <div className="rail-wrap">{!edge.start && <button type="button" className="rail-nav prev" aria-label={t('marketplace.prevCategories')} onClick={() => scroll(-1)}><ChevronLeft size={20} aria-hidden="true"/></button>}<nav className="cat-rail" ref={rail} onScroll={sync} aria-label={t('common.category')}><Link className={!current ? 'selected' : ''} aria-current={!current ? 'page' : undefined} to="/listings"><span className="cat-pic tone-1"><Grid2X2 aria-hidden="true"/></span><span>{t('nav.footerAllItems')}</span></Link>{roots.map((category, i) => {
    const Icon = categoryIcon(category.name); const image = categoryImage(category.name);
    return <Link key={category.id} className={String(category.id) === current ? 'selected' : ''} aria-current={String(category.id) === current ? 'page' : undefined} to={`/listings?categoryId=${category.id}`}><span className={`cat-pic tone-${i % 4}`}><Icon aria-hidden="true"/>{image && <img src={image} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true; }}/>}</span><span>{translateCategoryName(category.name, t)}</span></Link>;
  })}</nav>{!edge.end && <button type="button" className="rail-nav next" aria-label={t('marketplace.nextCategories')} onClick={() => scroll(1)}><ChevronRight size={20} aria-hidden="true"/></button>}</div>;
}
export function CategoryMenu({ categories }: { categories: Category[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false); const wrapper = useRef<HTMLDivElement>(null); const trigger = useRef<HTMLButtonElement>(null); const id = useId();
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!wrapper.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const roots = categories.filter(c => c.isActive && (!c.parentId || !categories.some(p => p.id === c.parentId)));
  return <div className="category-menu" ref={wrapper} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}><button className="icon-btn" ref={trigger} aria-expanded={open} aria-controls={id} aria-label={t('common.category')} onClick={() => setOpen(!open)}><Menu size={20} aria-hidden="true"/></button>{open && <nav className="category-popover" id={id} aria-label={t('marketplace.allCategories')}><Link to="/listings" onClick={() => setOpen(false)}>{t('nav.footerAllItems')}<ChevronRight size={16} aria-hidden="true"/></Link>{roots.map(c => {
    const Icon = categoryIcon(c.name); const children = categories.filter(child => child.parentId === c.id && child.isActive);
    return <div className="category-family" key={c.id}><Link to={`/listings?categoryId=${c.id}`} onClick={() => setOpen(false)}><Icon size={20} aria-hidden="true"/>{translateCategoryName(c.name, t)}<ChevronRight size={16} aria-hidden="true"/></Link>{children.length > 0 && <div className="category-children">{children.map(child => <Link key={child.id} to={`/listings?categoryId=${child.id}`} onClick={() => setOpen(false)}>{translateCategoryName(child.name, t)}</Link>)}</div>}</div>;
  })}{roots.length === 0 && <p>{t('marketplace.categoriesLoading')}</p>}</nav>}</div>;
}
export function ProductCard({ listing }: { listing: Listing }) {
  const { t } = useTranslation();
  const date = listing.publishedAt || listing.createdAt;
  const coverImage = listing.images?.find(img => isDisplayableImageUrl(img.storageKey)) || (isDisplayableImageUrl(listing.images?.[0]?.storageKey) ? listing.images[0] : null);
  const conditionKey: Record<string, string> = { NEW: 'common.conditionNew', LIKE_NEW: 'common.conditionLikeNew', USED: 'common.conditionUsed' };

  return <article className="product-card" data-testid="product-card">
    <div className="product-media">
      <Link to={`/listings/${listing.id}`} tabIndex={-1} aria-hidden="true">
        {coverImage ? (
          <div className="product-cover-image">
            <img src={coverImage.storageKey} alt={listing.title} loading="lazy" />
          </div>
        ) : (
          <div className="image-placeholder">
            <span className="placeholder-frame"><ImageOff size={30} strokeWidth={1.4} aria-hidden="true"/></span>
            <span>{t('marketplace.noImage')}</span>
          </div>
        )}
      </Link>
      <FavoriteButton id={listing.id} title={listing.title} compact/>
    </div>
    <div className="product-copy"><Link className="product-title" title={listing.title} to={`/listings/${listing.id}`}>{listing.title}</Link><strong className="product-price">{money(listing.price)}</strong><p className="product-condition"><span>{t(conditionKey[listing.itemCondition] || 'common.conditionUnknown')}</span>{listing.conditionPercent != null && <span className="condition-percent">{listing.conditionPercent}%</span>}</p><p className="product-category">{translateCategoryName(listing.category?.name, t)}</p><time dateTime={date}>{t('common.posted')} {displayDate(date)}</time></div>
  </article>;
}
export function FilterControls({ filters, categories, update }: { filters: Filters; categories: Category[]; update: (value: Partial<Filters>) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false); const [draft, setDraft] = useState(filters); const [error, setError] = useState(''); const errorId = useId();
  const count = [filters.categoryId, filters.minPrice || filters.maxPrice, filters.condition].filter(Boolean).length;
  const conditionKey: Record<string, string> = { NEW: 'common.conditionNew', LIKE_NEW: 'common.conditionLikeNew', USED: 'common.conditionUsed' };
  return <div className="filter-group"><Modal title={t('marketplace.filterTitle')} open={open} onOpenChange={value => { setOpen(value); if (value) { setDraft(filters); setError(''); } }} trigger={<Button className={count ? 'filter-active' : ''}><SlidersHorizontal size={18} aria-hidden="true"/>{t('marketplace.filters')}{count > 0 ? ` (${count})` : ''}<ChevronDown size={15} aria-hidden="true"/></Button>}>
    <form className="filter-form" onSubmit={e => { e.preventDefault(); if (draft.minPrice && draft.maxPrice && Number(draft.minPrice) > Number(draft.maxPrice)) { setError(t('marketplace.priceRangeError')); return; } update({ categoryId: draft.categoryId, minPrice: draft.minPrice, maxPrice: draft.maxPrice, condition: draft.condition, page: 0 }); setOpen(false); }}>
      <label>{t('common.category')}<select value={draft.categoryId} onChange={e => setDraft({ ...draft, categoryId: e.target.value })}><option value="">{t('marketplace.allCategories')}</option>{categories.filter(c => c.isActive).map(c => <option key={c.id} value={c.id}>{c.parentId ? '— ' : ''}{translateCategoryName(c.name, t)}</option>)}</select></label>
      <fieldset><legend>{t('marketplace.priceRange')}</legend><div className="price-fields"><label>{t('marketplace.minPrice')}<input type="number" min="0" step="0.01" inputMode="decimal" value={draft.minPrice} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} onChange={e => { setError(''); setDraft({ ...draft, minPrice: e.target.value }); }}/></label><label>{t('marketplace.maxPrice')}<input type="number" min="0" step="0.01" inputMode="decimal" value={draft.maxPrice} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} onChange={e => { setError(''); setDraft({ ...draft, maxPrice: e.target.value }); }}/></label></div>{error && <p id={errorId} className="field-error" role="alert">{error}</p>}</fieldset>
      <fieldset><legend>{t('common.condition')}</legend><div className="condition-options">{(['', 'NEW', 'LIKE_NEW', 'USED'] as const).map(c => <label key={c || 'all'}><input type="radio" name="condition" checked={draft.condition === c} onChange={() => setDraft({ ...draft, condition: c })}/>{c ? t(conditionKey[c]) : t('common.all')}</label>)}</div></fieldset>
      <div className="dialog-actions"><Button type="button" onClick={() => { setError(''); setDraft({ ...draft, categoryId: '', minPrice: '', maxPrice: '', condition: '' }); }}>{t('common.reset')}</Button><Button type="submit" className="primary">{t('marketplace.applyFilters')}</Button></div>
    </form></Modal>
    <label className="inline-category"><span className="sr-only">{t('marketplace.filterByCategory')}</span><select value={filters.categoryId} onChange={e => update({ categoryId: e.target.value, page: 0 })}><option value="">{t('marketplace.anyCategory')}</option>{categories.filter(c => c.isActive).map(c => <option key={c.id} value={c.id}>{translateCategoryName(c.name, t)}</option>)}</select></label>
    <label className="inline-condition"><span className="sr-only">{t('marketplace.filterByCondition')}</span><select value={filters.condition} onChange={e => update({ condition: e.target.value as Filters['condition'], page: 0 })}><option value="">{t('marketplace.anyCondition')}</option>{Object.keys(conditionKey).map(value => <option value={value} key={value}>{t(conditionKey[value])}</option>)}</select></label>
  </div>;
}
export function Pagination({ page, totalPages, update }: { page: number; totalPages: number; update: (page: number) => void }) {
  const { t } = useTranslation();
  if (totalPages <= 1 && page === 0) return null;
  return <nav aria-label={t('marketplace.pagination')} className="pagination"><Button disabled={page === 0} onClick={() => update(page - 1)}>{t('common.previousPage')}</Button><span aria-live="polite">{t('common.pageOf', { page: page + 1, total: Math.max(totalPages, 1) })}</span><Button disabled={page + 1 >= totalPages} onClick={() => update(page + 1)}>{t('common.nextPage')}</Button></nav>;
}
export function ActiveFilters({ filters, categories, update }: { filters: Filters; categories: Category[]; update: (value: Partial<Filters>) => void }) {
  const { t } = useTranslation();
  const chips: { text: string; patch: Partial<Filters> }[] = [];
  if (filters.keyword) chips.push({ text: `${t('common.keyword')}: ${filters.keyword}`, patch: { keyword: '' } });
  if (filters.categoryId) chips.push({ text: translateCategoryName(categories.find(c => String(c.id) === filters.categoryId)?.name, t) || `${t('common.category')} #${filters.categoryId}`, patch: { categoryId: '' } });
  if (filters.condition) chips.push({ text: conditionLabels[filters.condition], patch: { condition: '' } });
  if (filters.minPrice || filters.maxPrice) chips.push({ text: `${money(Number(filters.minPrice || 0))} – ${filters.maxPrice ? money(Number(filters.maxPrice)) : t('common.noLimit')}`, patch: { minPrice: '', maxPrice: '' } });
  if (!chips.length) return null;
  return <div className="active-filters" aria-label={t('marketplace.activeFilters')}>{chips.map(chip => <button key={chip.text} onClick={() => update({ ...chip.patch, page: 0 })} aria-label={`${t('common.remove')} ${chip.text}`}>{chip.text}<X size={14} aria-hidden="true"/></button>)}<Link className="clear-filters" to={`/listings?${writeFilters({ ...filters, keyword: '', categoryId: '', condition: '', minPrice: '', maxPrice: '', page: 0 })}`}>{t('common.clearFilters')}</Link></div>;
}
