import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { apiQuery, readFilters, writeFilters } from './query';
import { ProductCard, ListingRow, Pagination, FilterControls, CategoryMenu } from './components';
import { displayDate, money, type Listing } from '@/shared/api';
const listing: Listing = { id: 7, sellerId: 2, title: 'Giáo trình giải tích', description: '', price: 50000, category: null, status: 'PUBLISHED', itemCondition: 'USED', conditionPercent: 80, publishedAt: '2026-11-12T11:00:00', createdAt: '2026-11-10T10:00:00', images: [{ id: 1, storageKey: 'private/never-load-this.jpg', mimeType: 'image/jpeg', sortOrder: 0 }] };
describe('query contract', () => {
  it('preserves supported filters through URL round trip', () => { const filters = readFilters(new URLSearchParams('keyword=laptop&categoryId=3&condition=USED&minPrice=0&maxPrice=500000&page=2&sort=price-asc')); expect(readFilters(writeFilters(filters))).toEqual(filters); expect(apiQuery(filters)).toEqual({ keyword: 'laptop', categoryId: '3', condition: 'USED', minPrice: '0', maxPrice: '500000', page: 2, size: 24, sortBy: 'price', sortDir: 'ASC', status: 'PUBLISHED' }); });
  it.each(['-1', 'NaN', '1.2', '999999999999999999999'])('rejects invalid page %s', page => expect(readFilters(new URLSearchParams({ page })).page).toBe(0));
  it('rejects unsupported conditions, sort and location', () => { expect(apiQuery(readFilters(new URLSearchParams('condition=FAIR&sort=__proto__&location=1')))).toEqual({ page: 0, size: 24, status: 'PUBLISHED', sortBy: 'createdAt', sortDir: 'DESC' }); });
  it('rejects malformed or reversed prices', () => { expect(readFilters(new URLSearchParams('minPrice=100&maxPrice=50')).minPrice).toBe(''); expect(readFilters(new URLSearchParams('minPrice=-1')).minPrice).toBe(''); });
});
describe('presentation and interactions', () => {
  it('formats VNĐ and preserves calendar date without inventing timezone', () => { expect(money(50000)).toContain('50.000'); expect(displayDate('2026-11-12T23:50:00')).toBe('12/11/2026'); expect(displayDate(null)).toBe('Chưa rõ ngày đăng'); });
  it('never guesses a storageKey URL, seller verification or location', () => { render(<MemoryRouter><ProductCard listing={listing}/></MemoryRouter>); expect(screen.getByText('Chưa có ảnh sản phẩm')).toBeInTheDocument(); expect(screen.queryByRole('img')).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: /Lưu/ })).toBeEnabled(); expect(screen.getByText(listing.title)).toHaveAttribute('href', '/listings/7'); });
  it('listing row links the image, skips videos in the photo count and hides percent for new items', () => {
    const images = [{ id: 1, storageKey: 'data:image/jpeg;base64,AA', mimeType: 'image/jpeg', sortOrder: 0 }, { id: 2, storageKey: 'https://example.test/clip.mp4', mimeType: 'video/mp4', sortOrder: 1 }];
    const { container, rerender } = render(<MemoryRouter><ListingRow listing={{ ...listing, images }} index={13}/></MemoryRouter>);
    expect(screen.getByRole('article')).toHaveStyle('--i: 1');
    expect(screen.getByRole('link', { name: `Xem ${listing.title}` })).toHaveAttribute('href', '/listings/7');
    expect(container.querySelector('.badge-count')?.textContent?.trim()).toBe('1');
    expect(screen.getByText(/còn 80%/)).toBeInTheDocument();
    rerender(<MemoryRouter><ListingRow listing={{ ...listing, itemCondition: 'NEW' }}/></MemoryRouter>);
    expect(screen.queryByText(/còn 80%/)).toBeNull();
  });
  it('paging boundaries prevent invalid navigation', () => { const update = vi.fn(); render(<Pagination page={0} totalPages={3} update={update}/>); expect(screen.getByText('Trang trước')).toBeDisabled(); fireEvent.click(screen.getByText('Trang sau')); expect(update).toHaveBeenCalledWith(1); });
  it('exposes a useful path for out-of-range pages even with zero results', () => { render(<Pagination page={4} totalPages={0} update={vi.fn()}/>); expect(screen.getByText('Trang trước')).toBeEnabled(); expect(screen.getByText('Trang sau')).toBeDisabled(); });
  it('invalid price range keeps dialog open and explains the error', () => { render(<FilterControls filters={readFilters(new URLSearchParams())} categories={[]} update={vi.fn()}/>); fireEvent.click(screen.getByRole('button', { name: 'Bộ lọc' })); fireEvent.change(screen.getByLabelText('Giá thấp nhất'), { target: { value: '100' } }); fireEvent.change(screen.getByLabelText('Giá cao nhất'), { target: { value: '50' } }); fireEvent.click(screen.getByText('Áp dụng bộ lọc')); expect(screen.getByRole('alert')).toHaveTextContent('Giá thấp nhất phải nhỏ hơn'); expect(screen.getByRole('dialog')).toBeInTheDocument(); });
  it('category menu shows the hovered category\'s children', () => {
    const cat = (id: number, name: string, parentId: number | null = null) => ({ id, name, parentId, slug: name, isActive: true, createdAt: '' });
    render(<MemoryRouter><CategoryMenu categories={[cat(1, 'Sách'), cat(2, 'Thiết bị'), cat(3, 'Laptop', 2)]}/></MemoryRouter>);
    fireEvent.click(screen.getByRole('button'));
    const family = (name: string) => screen.getByRole('link', { name }).closest('.category-family');
    expect(family('Sách')).toHaveClass('active'); expect(family('Sách')).toHaveTextContent('Chưa có danh mục con');
    fireEvent.mouseEnter(family('Thiết bị')!);
    expect(family('Laptop')).toHaveClass('active'); expect(family('Sách')).not.toHaveClass('active');
  });
  it('category menu closes with Escape and restores focus', () => { render(<MemoryRouter><CategoryMenu categories={[]}/></MemoryRouter>); const button = screen.getByRole('button', { name: 'Danh mục' }); fireEvent.click(button); expect(button).toHaveAttribute('aria-expanded', 'true'); fireEvent.keyDown(document, { key: 'Escape' }); expect(button).toHaveAttribute('aria-expanded', 'false'); expect(button).toHaveFocus(); });
});
