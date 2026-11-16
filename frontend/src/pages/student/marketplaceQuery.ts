import type { ListingQuery } from '@/api/marketplaceApi';
export const sortOptions = { newest: ['createdAt', 'DESC'], oldest: ['createdAt', 'ASC'], priceAsc: ['price', 'ASC'], priceDesc: ['price', 'DESC'] } as const;
function positive(value: string | null) { return value && /^\d{1,12}$/.test(value) ? value : undefined; }
export function parseListingQuery(params: URLSearchParams): ListingQuery {
  const sortKey = params.get('sort') || 'newest';
  const sort = Object.prototype.hasOwnProperty.call(sortOptions, sortKey) ? sortOptions[sortKey as keyof typeof sortOptions] : sortOptions.newest;
  const page = Number(params.get('page') || 0);
  return { keyword: (params.get('keyword') || params.get('search') || '').trim().slice(0, 200) || undefined, categoryId: positive(params.get('categoryId')), minPrice: positive(params.get('minPrice')), maxPrice: positive(params.get('maxPrice')), condition: ['NEW', 'LIKE_NEW', 'USED'].includes(params.get('condition') || '') ? params.get('condition')! : undefined, page: Number.isSafeInteger(page) && page >= 0 ? Math.min(page, 100000) : 0, size: 16, sortBy: sort[0], sortDir: sort[1] };
}
