import { apiClient } from './client';
import type { ApiResponse, PagedResponse } from '@/types/api';
export interface Category { id: number; parentId: number | null; name: string; isActive: boolean }
export interface Listing { id: number; title: string; price: number; category: Category | null; itemCondition: string; conditionPercent: number | null; createdAt: string; publishedAt: string | null; images: { storageKey: string }[] }
export interface ListingQuery { keyword?: string; categoryId?: string; minPrice?: string; maxPrice?: string; condition?: string; page: number; size: number; sortBy: string; sortDir: string }
async function get<T>(path: string, params: object, signal: AbortSignal): Promise<T> {
  const response = await apiClient.get<ApiResponse<T>>(path, { params, signal });
  if (!response.data.success) throw new Error(response.data.message);
  return response.data.data;
}
export const marketplaceApi = {
  categories: (signal: AbortSignal) => get<Category[]>('/api/v1/categories', {}, signal),
  listings: (query: ListingQuery, signal: AbortSignal) => get<PagedResponse<Listing>>('/api/v1/listings', { ...query, status: 'PUBLISHED' }, signal),
};
