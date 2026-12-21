import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@/i18n/config';
import { ListingModerationTab } from './ListingModerationTab';

const listing = (id: number, title: string, price: number) => ({ id, sellerId: 1, title, description: '', price, itemCondition: 'USED', status: 'PENDING_REVIEW', createdAt: '2026-12-01T00:00:00', images: [] });
vi.mock('../moderatorApi', () => ({
  moderatorApi: {
    getListings: vi.fn(async () => [listing(1, 'Laptop Dell 17 triệu', 17_000_000), listing(2, 'Quạt Senko', 900_000), listing(3, 'fsdfds', 50_000)]),
    getPriceCheck: vi.fn(async (id: number) => ({
      1: { available: true, newPrice: 25_000_000, fairLow: 12_000_000, fairHigh: 18_000_000, verdict: 'FAIR' },
      2: { available: true, newPrice: 1_000_000, fairLow: 350_000, fairHigh: 650_000, verdict: 'HIGH' },
      3: { available: false },
    } as Record<number, unknown>)[id]),
  },
}));

describe('ListingModerationTab abnormal price', () => {
  it('flags only listings whose price-check verdict is HIGH, not a fixed 10M threshold', async () => {
    render(<ListingModerationTab/>);
    const laptopRow = (await screen.findByText('Laptop Dell 17 triệu')).closest('tr')!;
    expect(await within(laptopRow).findByText('Hợp lý: 12 triệu–18 triệu (giá mới ~25 triệu)')).toBeInTheDocument();
    expect(within(laptopRow).queryByText('Giá cao hơn khoảng hợp lý')).not.toBeInTheDocument();
    const fanRow = screen.getByText('Quạt Senko').closest('tr')!;
    expect(await within(fanRow).findByText('Giá cao hơn khoảng hợp lý')).toBeInTheDocument();
    expect(await within(screen.getByText('fsdfds').closest('tr')!).findByText('Chưa đủ dữ liệu giá')).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue(/Chờ duyệt|PENDING/i), { target: { value: 'ABNORMAL_PRICE' } });
    expect(await screen.findByText('Quạt Senko')).toBeInTheDocument();
    expect(screen.queryByText('Laptop Dell 17 triệu')).not.toBeInTheDocument();
  });
});
