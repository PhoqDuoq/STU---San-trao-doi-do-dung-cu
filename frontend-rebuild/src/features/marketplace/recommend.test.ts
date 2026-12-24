import { beforeEach, describe, expect, it, vi } from 'vitest';
import { publicApi, type Listing } from '@/shared/api';
import { mergeRecommendations, recommendListings, topCategories } from './recommend';

const listing = (id: number, sellerId = 9): Listing => ({ id, sellerId, title: `#${id}`, description: '', price: 1, category: null, status: 'PUBLISHED', itemCondition: 'USED', conditionPercent: null, publishedAt: null, createdAt: '2026-12-01T00:00:00', images: [] });

describe('recommendations', () => {
  beforeEach(() => localStorage.clear());

  it('scores a view as 1 and a saved listing as 3, keeping the top 3 categories', () => {
    const viewed = [{ listingId: 1, categoryId: 1 }, { listingId: 2, categoryId: 1 }, { listingId: 3, categoryId: 2 }, { listingId: 4, categoryId: 4 }, { listingId: 5, categoryId: null }];
    expect(topCategories(viewed, [3, null])).toEqual([3, 1, 2]);
  });

  it('drops duplicates, own listings and already viewed listings', () => {
    const merged = mergeRecommendations([[listing(1), listing(2), listing(3, 42)], [listing(2), listing(4), listing(5)]], 42, new Set([4]));
    expect(merged.map(l => l.id)).toEqual([1, 2, 5]);
  });

  it('a new user gets no recommendations (feed falls back to newest) without calling the listing API', async () => {
    const fetchSpy = vi.spyOn(publicApi, 'get');
    expect(await recommendListings(new AbortController().signal, undefined, [])).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
