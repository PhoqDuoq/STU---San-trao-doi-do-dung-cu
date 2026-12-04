import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Armchair, BookOpen, ChevronDown, ChevronRight, FlaskConical, Grid2X2, Heart, ImageOff, Laptop, MapPin, Package, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category, Listing } from '@/shared/api';
import { conditionLabels, displayDate, isDisplayableImageUrl, money } from '@/shared/api';
import { Button, Modal } from '@/shared/ui';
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
export function SearchBox({ keyword = '', compact = false }: { keyword?: string; compact?: boolean }) {
  const [text, setText] = useState(keyword); const navigate = useNavigate(); const id = useId();
  useEffect(() => setText(keyword), [keyword]);
  return <form role="search" className={`search-box ${compact ? 'compact' : ''}`} onSubmit={e => { e.preventDefault(); navigate(`/listings?${new URLSearchParams(text.trim() ? { keyword: text.trim() } : {})}`); }}>
    <Search className="search-icon" aria-hidden="true"/><label className="sr-only" htmlFor={id}>Tìm đồ dùng</label>
    <input id={id} type="search" maxLength={200} value={text} onChange={e => setText(e.target.value)} placeholder="Bạn muốn tìm gì?" autoComplete="off"/>
    {text && <button className="icon-button clear-search" type="button" aria-label="Xóa từ khóa" onClick={() => setText('')}><X size={18} aria-hidden="true"/></button>}
    {!compact && <span className="search-campus"><MapPin size={18} aria-hidden="true"/> Cộng đồng STU</span>}
    <Button className="primary" type="submit" aria-label="Tìm kiếm"><Search size={18} aria-hidden="true"/><span>Tìm kiếm</span></Button>
  </form>;
}
export function CategoryRail({ categories, current = '' }: { categories: Category[]; current?: string }) {
  const roots = categories.filter(c => c.isActive && (!c.parentId || !categories.some(parent => parent.id === c.parentId)));
  return <nav className="category-rail" aria-label="Danh mục đồ dùng"><Link className={!current ? 'selected' : ''} aria-current={!current ? 'page' : undefined} to="/listings"><span className="category-picture"><Grid2X2 aria-hidden="true"/></span><span>Tất cả đồ dùng</span></Link>{roots.map((category, i) => {
    const Icon = categoryIcon(category.name);
    return <Link key={category.id} className={String(category.id) === current ? 'selected' : ''} aria-current={String(category.id) === current ? 'page' : undefined} to={`/listings?categoryId=${category.id}`}><span className={`category-picture tone-${i % 4}`}><Icon aria-hidden="true"/></span><span>{category.name}</span></Link>;
  })}</nav>;
}
export function CategoryMenu({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false); const wrapper = useRef<HTMLDivElement>(null); const trigger = useRef<HTMLButtonElement>(null); const id = useId();
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!wrapper.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const roots = categories.filter(c => c.isActive && (!c.parentId || !categories.some(p => p.id === c.parentId)));
  return <div className="category-menu" ref={wrapper} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}><button className="category-trigger" ref={trigger} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Grid2X2 size={18} aria-hidden="true"/>Danh mục<ChevronDown size={16} aria-hidden="true"/></button>{open && <nav className="category-popover" id={id} aria-label="Tất cả danh mục"><Link to="/listings" onClick={() => setOpen(false)}>Tất cả đồ dùng<ChevronRight size={16} aria-hidden="true"/></Link>{roots.map(c => {
    const Icon = categoryIcon(c.name); const children = categories.filter(child => child.parentId === c.id && child.isActive);
    return <div className="category-family" key={c.id}><Link to={`/listings?categoryId=${c.id}`} onClick={() => setOpen(false)}><Icon size={20} aria-hidden="true"/>{c.name}<ChevronRight size={16} aria-hidden="true"/></Link>{children.length > 0 && <div className="category-children">{children.map(child => <Link key={child.id} to={`/listings?categoryId=${child.id}`} onClick={() => setOpen(false)}>{child.name}</Link>)}</div>}</div>;
  })}{roots.length === 0 && <p>Danh mục đang được tải. Bạn vẫn có thể xem tất cả đồ dùng.</p>}</nav>}</div>;
}
export function ProductCard({ listing }: { listing: Listing }) {
  const date = listing.publishedAt || listing.createdAt;
  const coverImage = listing.images?.find(img => isDisplayableImageUrl(img.storageKey)) || (isDisplayableImageUrl(listing.images?.[0]?.storageKey) ? listing.images[0] : null);

  return <article className="product-card" data-testid="product-card">
    <div className="product-media">
      <Link to={`/listings/${listing.id}`} aria-label={`Xem ${listing.title}`}>
        {coverImage ? (
          <div className="product-cover-image">
            <img src={coverImage.storageKey} alt={listing.title} loading="lazy" />
          </div>
        ) : (
          <div className="image-placeholder">
            <span className="placeholder-frame"><ImageOff size={30} strokeWidth={1.4} aria-hidden="true"/></span>
            <span>Chưa có ảnh sản phẩm</span>
          </div>
        )}
      </Link>
      <FavoriteButton id={listing.id} title={listing.title} compact/>
    </div>
    <div className="product-copy"><Link className="product-title" title={listing.title} to={`/listings/${listing.id}`}>{listing.title}</Link><strong className="product-price">{money(listing.price)}</strong><p className="product-condition"><span>{conditionLabels[listing.itemCondition] || 'Chưa rõ tình trạng'}</span>{listing.conditionPercent != null && <span className="condition-percent">{listing.conditionPercent}%</span>}</p><p className="product-category">{listing.category?.name || 'Chưa phân loại'}</p><time dateTime={date}>Đăng {displayDate(date)}</time></div>
  </article>;
}
export function FilterControls({ filters, categories, update }: { filters: Filters; categories: Category[]; update: (value: Partial<Filters>) => void }) {
  const [open, setOpen] = useState(false); const [draft, setDraft] = useState(filters); const [error, setError] = useState(''); const errorId = useId();
  const count = [filters.categoryId, filters.minPrice || filters.maxPrice, filters.condition].filter(Boolean).length;
  return <div className="filter-group"><Modal title="Lọc đồ dùng" open={open} onOpenChange={value => { setOpen(value); if (value) { setDraft(filters); setError(''); } }} trigger={<Button className={count ? 'filter-active' : ''}><SlidersHorizontal size={18} aria-hidden="true"/>Bộ lọc{count > 0 ? ` (${count})` : ''}<ChevronDown size={15} aria-hidden="true"/></Button>}>
    <form className="filter-form" onSubmit={e => { e.preventDefault(); if (draft.minPrice && draft.maxPrice && Number(draft.minPrice) > Number(draft.maxPrice)) { setError('Giá thấp nhất phải nhỏ hơn hoặc bằng giá cao nhất.'); return; } update({ categoryId: draft.categoryId, minPrice: draft.minPrice, maxPrice: draft.maxPrice, condition: draft.condition, page: 0 }); setOpen(false); }}>
      <label>Danh mục<select value={draft.categoryId} onChange={e => setDraft({ ...draft, categoryId: e.target.value })}><option value="">Tất cả danh mục</option>{categories.filter(c => c.isActive).map(c => <option key={c.id} value={c.id}>{c.parentId ? '— ' : ''}{c.name}</option>)}</select></label>
      <fieldset><legend>Khoảng giá (VNĐ)</legend><div className="price-fields"><label>Giá thấp nhất<input type="number" min="0" step="0.01" inputMode="decimal" value={draft.minPrice} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} onChange={e => { setError(''); setDraft({ ...draft, minPrice: e.target.value }); }}/></label><label>Giá cao nhất<input type="number" min="0" step="0.01" inputMode="decimal" value={draft.maxPrice} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} onChange={e => { setError(''); setDraft({ ...draft, maxPrice: e.target.value }); }}/></label></div>{error && <p id={errorId} className="field-error" role="alert">{error}</p>}</fieldset>
      <fieldset><legend>Tình trạng</legend><div className="condition-options">{(['', 'NEW', 'LIKE_NEW', 'USED'] as const).map(c => <label key={c || 'all'}><input type="radio" name="condition" checked={draft.condition === c} onChange={() => setDraft({ ...draft, condition: c })}/>{c ? conditionLabels[c] : 'Tất cả'}</label>)}</div></fieldset>
      <div className="dialog-actions"><Button type="button" onClick={() => { setError(''); setDraft({ ...draft, categoryId: '', minPrice: '', maxPrice: '', condition: '' }); }}>Đặt lại</Button><Button type="submit" className="primary">Áp dụng bộ lọc</Button></div>
    </form></Modal>
    <label className="inline-category"><span className="sr-only">Lọc danh mục</span><select value={filters.categoryId} onChange={e => update({ categoryId: e.target.value, page: 0 })}><option value="">Mọi danh mục</option>{categories.filter(c => c.isActive).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label className="inline-condition"><span className="sr-only">Lọc tình trạng</span><select value={filters.condition} onChange={e => update({ condition: e.target.value as Filters['condition'], page: 0 })}><option value="">Mọi tình trạng</option>{Object.entries(conditionLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
  </div>;
}
export function Pagination({ page, totalPages, update }: { page: number; totalPages: number; update: (page: number) => void }) {
  if (totalPages <= 1 && page === 0) return null;
  return <nav aria-label="Phân trang" className="pagination"><Button disabled={page === 0} onClick={() => update(page - 1)}>Trang trước</Button><span aria-live="polite">Trang {page + 1} / {Math.max(totalPages, 1)}</span><Button disabled={page + 1 >= totalPages} onClick={() => update(page + 1)}>Trang sau</Button></nav>;
}
export function ActiveFilters({ filters, categories, update }: { filters: Filters; categories: Category[]; update: (value: Partial<Filters>) => void }) {
  const chips: { text: string; patch: Partial<Filters> }[] = [];
  if (filters.keyword) chips.push({ text: `Từ khóa: ${filters.keyword}`, patch: { keyword: '' } });
  if (filters.categoryId) chips.push({ text: categories.find(c => String(c.id) === filters.categoryId)?.name || `Danh mục #${filters.categoryId}`, patch: { categoryId: '' } });
  if (filters.condition) chips.push({ text: conditionLabels[filters.condition], patch: { condition: '' } });
  if (filters.minPrice || filters.maxPrice) chips.push({ text: `${money(Number(filters.minPrice || 0))} – ${filters.maxPrice ? money(Number(filters.maxPrice)) : 'Không giới hạn'}`, patch: { minPrice: '', maxPrice: '' } });
  if (!chips.length) return null;
  return <div className="active-filters" aria-label="Bộ lọc đang áp dụng">{chips.map(chip => <button key={chip.text} onClick={() => update({ ...chip.patch, page: 0 })} aria-label={`Bỏ ${chip.text}`}>{chip.text}<X size={14} aria-hidden="true"/></button>)}<Link className="clear-filters" to={`/listings?${writeFilters({ ...filters, keyword: '', categoryId: '', condition: '', minPrice: '', maxPrice: '', page: 0 })}`}>Xóa bộ lọc</Link></div>;
}
