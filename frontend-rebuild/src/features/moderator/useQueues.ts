import { useCallback, useRef, useState } from 'react';
import axios from 'axios';
import { errorText } from '@/shared/api';
import { getDisputes, getListing, getListings, getReports } from './moderatorApi';
import type { Deal, ModListing, ReportItem, Slice } from './types';

/** Hàng chờ dùng chung cho Tổng quan, Duyệt tin, Báo cáo và ô tìm nhanh. */
export type QueueKey = 'pending' | 'reports' | 'openDeals' | 'closedDeals';

export interface Queues {
  pending: Slice<ModListing> | null;
  reports: Slice<ReportItem> | null;
  openDeals: Slice<Deal> | null;
  closedDeals: Slice<Deal> | null;
}

const loaders: { [K in QueueKey]: () => Promise<Queues[K]> } = {
  pending: () => getListings('PENDING_REVIEW'),
  reports: getReports,
  openDeals: () => getDisputes(false),
  closedDeals: () => getDisputes(true),
};
const ALL = Object.keys(loaders) as QueueKey[];

/** Tin đã tải về theo id; null = không còn tồn tại (đã xoá). */
export type ListingCache = Record<number, ModListing | null | undefined>;

export function useQueues() {
  const [data, setData] = useState<Queues>({ pending: null, reports: null, openDeals: null, closedDeals: null });
  const [errors, setErrors] = useState<Partial<Record<QueueKey, string>>>({});
  const seq = useRef<Partial<Record<QueueKey, number>>>({});

  const reload = useCallback(async (keys: QueueKey[] = ALL) => {
    const mine = keys.map((k) => (seq.current[k] = (seq.current[k] || 0) + 1));
    const results = await Promise.allSettled(keys.map((k) => loaders[k]()));
    const patch: Partial<Queues> = {};
    const errs: Partial<Record<QueueKey, string>> = {};
    const fresh: QueueKey[] = [];
    results.forEach((r, i) => {
      if (seq.current[keys[i]] !== mine[i]) return;
      fresh.push(keys[i]);
      if (r.status === 'fulfilled') Object.assign(patch, { [keys[i]]: r.value });
      else errs[keys[i]] = errorText(r.reason);
    });
    setData((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      fresh.forEach((k) => { delete next[k]; });
      return { ...next, ...errs };
    });
  }, []);

  /** Đổi hàng chờ tại chỗ sau một thao tác thành công (không chờ tải lại). */
  const patch = useCallback(<K extends QueueKey>(key: K, fn: (items: NonNullable<Queues[K]>['items']) => NonNullable<Queues[K]>['items'], totalDelta = 0) => {
    setData((prev) => {
      const cur = prev[key];
      if (!cur) return prev;
      return { ...prev, [key]: { items: fn(cur.items as never), total: Math.max(0, cur.total + totalDelta) } };
    });
  }, []);

  // Tin dùng để hiện tên, ảnh ở báo cáo và giao dịch; tải một lần cho mỗi id.
  const [listings, setListings] = useState<ListingCache>({});
  const asked = useRef(new Set<number>());
  const loadListings = useCallback((ids: number[]) => {
    const todo = [...new Set(ids)].filter((id) => !asked.current.has(id));
    todo.forEach((id) => asked.current.add(id));
    // shortcut: mỗi tin một yêu cầu (tối đa bằng số báo cáo đang tải); nhiều hơn thì cần API lấy theo danh sách id.
    todo.forEach((id) => {
      getListing(id).then(
        (l) => setListings((prev) => ({ ...prev, [id]: l })),
        (err) => {
          if (axios.isAxiosError(err) && err.response?.status === 404) setListings((prev) => ({ ...prev, [id]: null }));
          else asked.current.delete(id); // lỗi tạm thời: lần sau thử lại
        },
      );
    });
  }, []);

  return { data, errors, reload, patch, listings, loadListings };
}

export type QueuesApi = ReturnType<typeof useQueues>;
