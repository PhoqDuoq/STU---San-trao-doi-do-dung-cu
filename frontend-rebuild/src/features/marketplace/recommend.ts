import { getData, type Listing, type Page } from '@/shared/api';
import { searches, views, type ViewEntry } from './userActivity';

// Gợi ý "Dành cho bạn": chấm điểm danh mục từ lịch sử xem (+1) và tin đã lưu (+3), lấy 3 danh mục cao nhất
// và từ khóa tìm gần nhất, rồi gộp tin mới nhất của các nguồn đó. Trả [] khi chưa có dữ liệu (giao diện dùng "Mới nhất").
const NEWEST = { page: 0, size: 24, sortBy: 'createdAt', sortDir: 'DESC', status: 'PUBLISHED' };

export function topCategories(viewed: ViewEntry[], favoriteCategoryIds: (number | null | undefined)[], limit = 3): number[] {
  const score = new Map<number, number>();
  const add = (id: number | null | undefined, points: number) => { if (id) score.set(id, (score.get(id) || 0) + points); };
  viewed.forEach(v => add(v.categoryId, 1));
  favoriteCategoryIds.forEach(id => add(id, 3));
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id);
}

export function mergeRecommendations(sources: Listing[][], userId: number | undefined, viewedIds: Set<number>): Listing[] {
  const seen = new Set<number>(); const out: Listing[] = [];
  for (const listing of sources.flat()) {
    if (seen.has(listing.id) || listing.sellerId === userId || viewedIds.has(listing.id)) continue;
    seen.add(listing.id); out.push(listing);
  }
  return out;
}

export async function recommendListings(signal: AbortSignal, userId: number | undefined, favoriteListingIds: number[]): Promise<Listing[]> {
  const [viewed, recent] = await Promise.all([views().catch(() => []), searches('RECENT').catch(() => [])]);
  // API tin đã lưu không trả danh mục: đọc chi tiết vài tin đã lưu gần nhất để biết danh mục (lỗi thì bỏ qua).
  const favorites = await Promise.all(favoriteListingIds.slice(0, 10).map(id => getData<Listing>(`/api/v1/listings/${id}`, signal).catch(() => null)));
  const categories = topCategories(viewed, favorites.map(l => l?.category?.id));
  const keyword = recent[0] ? new URLSearchParams(recent[0].query).get('keyword') : null;
  const sources = [...categories.map(categoryId => ({ ...NEWEST, categoryId })), ...(keyword ? [{ ...NEWEST, keyword }] : [])];
  if (!sources.length) return [];
  const pages = await Promise.all(sources.map(params => getData<Page<Listing>>('/api/v1/listings', signal, params).then(p => p.content).catch(() => [] as Listing[])));
  return mergeRecommendations(pages, userId, new Set(viewed.map(v => v.listingId)));
}
