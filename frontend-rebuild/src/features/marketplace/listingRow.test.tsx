import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Listing } from '@/shared/api';

const getData = vi.fn((path: string) => Promise.resolve(
  path.endsWith('/public') ? { fullName: 'Hoàng Long' } : path.endsWith('/summary') ? { averageRating: 4.66, totalReviews: 3 } : { totalElements: 8 }));
vi.mock('@/shared/api', async importOriginal => ({ ...await importOriginal<typeof import('@/shared/api')>(), getData: (path: string) => getData(path) }));
const { ListingRow, loadSeller } = await import('./components');

const listing: Listing = { id: 7, sellerId: 2, title: 'Laptop Dell', description: '', price: 50000, category: null, status: 'PUBLISHED', itemCondition: 'USED', conditionPercent: 80, publishedAt: '2026-11-12T10:00:00', createdAt: '2026-11-12T10:00:00', images: [] };

describe('ListingRow seller line and boost badge', () => {
  it('shows seller name, rating and sold count, and the boosted badge only when boosted', async () => {
    const { rerender } = render(<MemoryRouter><ListingRow listing={{ ...listing, boosted: true }}/></MemoryRouter>);
    expect(await screen.findByText('Hoàng Long')).toBeInTheDocument();
    expect(screen.getByLabelText('Đánh giá 4.7 trên 5')).toBeInTheDocument();
    expect(screen.getByText('· 8 đã bán')).toBeInTheDocument();
    expect(screen.getByText('Tin ưu tiên')).toBeInTheDocument();
    rerender(<MemoryRouter><ListingRow listing={listing}/></MemoryRouter>);
    expect(screen.queryByText('Tin ưu tiên')).toBeNull();
  });
  it('fetches each seller once and retries after a failed profile load', async () => {
    getData.mockClear();
    await Promise.all([loadSeller(5), loadSeller(5)]);
    expect(getData).toHaveBeenCalledTimes(3);
    getData.mockImplementationOnce(() => Promise.reject(new Error('down')));
    await expect(loadSeller(6)).rejects.toThrow('down');
    await Promise.resolve();
    await expect(loadSeller(6)).resolves.toMatchObject({ name: 'Hoàng Long', sold: 8 });
  });
});
