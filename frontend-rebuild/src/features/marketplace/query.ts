// Chuyển bộ lọc tìm kiếm qua lại giữa URL, giao diện và tham số API.
import type { Condition } from '@/shared/api';
export const sorts = { newest: ['createdAt', 'DESC'], oldest: ['createdAt', 'ASC'], 'price-asc': ['price', 'ASC'], 'price-desc': ['price', 'DESC'] } as const;
export type Sort = keyof typeof sorts;
export interface Filters { keyword: string; categoryId: string; minPrice: string; maxPrice: string; condition: '' | Condition; sort: Sort; page: number }
const price = (value: string | null) => value !== null && /^\d+(\.\d{1,2})?$/.test(value) && Number.isFinite(Number(value)) ? value : '';
export function readFilters(params: URLSearchParams): Filters {
  const rawPage = Number(params.get('page') || 0);
  let minPrice = price(params.get('minPrice')); let maxPrice = price(params.get('maxPrice'));
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) { minPrice = ''; maxPrice = ''; }
  const condition = params.get('condition'); const sort = params.get('sort');
  return { keyword: (params.get('keyword') || '').trim().slice(0, 200), categoryId: /^\d+$/.test(params.get('categoryId') || '') ? params.get('categoryId')! : '', minPrice, maxPrice,
    condition: condition === 'NEW' || condition === 'LIKE_NEW' || condition === 'USED' ? condition : '',
    sort: sort && Object.hasOwn(sorts, sort) ? sort as Sort : 'newest', page: Number.isSafeInteger(rawPage) && rawPage >= 0 ? rawPage : 0 };
}
export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of ['keyword', 'categoryId', 'minPrice', 'maxPrice', 'condition'] as const) if (filters[key]) params.set(key, filters[key]);
  if (filters.sort !== 'newest') params.set('sort', filters.sort);
  if (filters.page > 0) params.set('page', String(filters.page));
  return params;
}
export function apiQuery(filters: Filters) {
  const [sortBy, sortDir] = sorts[filters.sort];
  return { ...Object.fromEntries(['keyword', 'categoryId', 'minPrice', 'maxPrice', 'condition'].filter(k => filters[k as keyof Filters] !== '').map(k => [k, filters[k as keyof Filters]])), page: filters.page, size: 24, sortBy, sortDir, status: 'PUBLISHED' };
}
