import { useEffect, useState } from 'react';
import { z } from 'zod';
import { protectedApi } from '@/features/session/client';
import { useSession } from '@/features/session/Session';
import type { Envelope, Listing, Page } from '@/shared/api';

export const listingSchema = z.object({
  categoryId: z.coerce.number().int().positive('Chọn danh mục.'),
  title: z.string().trim().min(1, 'Nhập tên đồ dùng.').max(200, 'Tối đa 200 ký tự.'),
  description: z.string().trim().min(1, 'Mô tả đồ dùng của bạn.'),
  price: z.preprocess(value => value === '' ? undefined : value, z.coerce.number().finite().min(0, 'Giá không được âm.')),
  itemCondition: z.enum(['NEW', 'LIKE_NEW', 'USED']),
  conditionPercent: z.preprocess(value => value === '' || value === undefined ? undefined : Number(value), z.number().int().min(1).max(100).optional()),
});
export type ListingFields = z.output<typeof listingSchema>;
export const statusLabels: Record<string, string> = { DRAFT: 'Tin nháp', PENDING_REVIEW: 'Chờ kiểm duyệt', PUBLISHED: 'Đang hiển thị', REJECTED: 'Bị từ chối', HIDDEN: 'Đã ẩn', SOLD: 'Đã bán', REMOVED: 'Đã gỡ' };
async function unwrap<T>(request: Promise<{ data: Envelope<T> }>): Promise<T> {
  const { data } = await request;
  if (!data.success) throw new Error(data.message || 'Chưa thực hiện được yêu cầu.');
  return data.data;
}
export const ownerApi = {
  mine: (page: number, signal: AbortSignal) => unwrap<Page<Listing>>(protectedApi.get('/api/v1/listings/my-listings', { params: { page, size: 12 }, signal })),
  detail: (id: number, signal: AbortSignal) => unwrap<Listing>(protectedApi.get(`/api/v1/listings/${id}`, { signal })),
  create: (fields: ListingFields, submitForReview: boolean, images?: { storageKey: string; mimeType: string; sortOrder: number }[]) =>
    unwrap<Listing>(protectedApi.post('/api/v1/listings', { ...fields, submitForReview, ...(images && images.length ? { images } : {}) })),
  // Never send images: []: it would delete existing image references.
  update: (id: number, fields: ListingFields, images?: { storageKey: string; mimeType: string; sortOrder: number }[]) =>
    unwrap<Listing>(protectedApi.put(`/api/v1/listings/${id}`, { ...fields, ...(images && images.length ? { images } : {}) })),
  review: (id: number) => unwrap<Listing>(protectedApi.post(`/api/v1/listings/${id}/submit-review`)),
  status: (id: number, status: 'HIDDEN' | 'PUBLISHED' | 'SOLD') => unwrap<Listing>(protectedApi.patch(`/api/v1/listings/${id}/status`, { status })),
};

const seenKey = (userId: number) => `stu:seen-rejected-listings:${userId}`;

function readSeenIds(userId: number): Set<number> {
  try {
    const raw = localStorage.getItem(seenKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'number') : []);
  } catch {
    return new Set();
  }
}

export function markRejectedListingsSeen(userId: number, ids: number[]) {
  if (!userId || !ids.length) return;
  const seen = readSeenIds(userId);
  let changed = false;
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      changed = true;
    }
  }
  if (changed) {
    try {
      localStorage.setItem(seenKey(userId), JSON.stringify([...seen]));
    } catch {
      // Ignore storage quota errors
    }
    window.dispatchEvent(new Event('stu:listing-alerts-changed'));
  }
}

export function useUnseenRejectedListingsCount() {
  const session = useSession();
  const [count, setCount] = useState(0);
  const userId = session.status === 'authenticated' ? session.user?.id : undefined;

  useEffect(() => {
    if (!userId) {
      setCount(0);
      return;
    }

    let cancelled = false;
    let controller = new AbortController();

    const refresh = () => {
      controller.abort();
      controller = new AbortController();
      void protectedApi
        .get<Envelope<Page<Listing>>>('/api/v1/listings/my-listings', {
          params: { page: 0, size: 50 },
          signal: controller.signal,
        })
        .then(({ data }) => {
          if (cancelled || !data.success || !data.data) return;
          const seen = readSeenIds(userId);
          const unseen = (data.data.content || []).filter(
            (item) => (item.status === 'REJECTED' || item.status === 'REMOVED') && !seen.has(item.id)
          ).length;
          setCount(unseen);
        })
        .catch(() => {
          // Ignore transient polling or abort errors
        });
    };

    refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 20000);
    window.addEventListener('stu:listing-alerts-changed', refresh);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('stu:listing-alerts-changed', refresh);
    };
  }, [userId]);

  return count;
}
