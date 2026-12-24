// Tải dữ liệu cho các panel quản trị; mỗi nguồn có trạng thái tải và lỗi riêng.
import { useCallback, useRef, useState } from 'react';
import { protectedApi } from '@/features/session/client';
import { errorText, type Envelope } from '@/shared/api';
import type {
  AccountAuditLogRow,
  AdminAuditLogRow,
  AdminCategoryRow,
  AdminInvoiceRow,
  AdminPackageRow,
  AdminUserRow,
  ListingLogRow,
  ListingStats,
  PageData,
  ReportStats,
} from './panels/types';

export function extractList<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object' && Array.isArray((raw as PageData<T>).content)) {
    return (raw as PageData<T>).content;
  }
  return [];
}

async function list<T>(url: string, params?: object): Promise<T[]> {
  const res = await (params ? protectedApi.get<Envelope<unknown>>(url, { params }) : protectedApi.get<Envelope<unknown>>(url));
  return extractList<T>(res.data?.data);
}

async function one<T>(url: string, params: object): Promise<T> {
  const res = await protectedApi.get<Envelope<T>>(url, { params });
  if (!res.data?.data) throw new Error(res.data?.message || 'Máy chủ không trả số liệu.');
  return res.data.data;
}

/** Endpoints verified against the backend controllers. */
export const ADMIN_API = {
  users: '/api/v1/users/admin/users',
  staff: '/api/v1/users/admin/staff',
  moderators: '/api/v1/users/admin/moderators',
  userStatus: (id: number) => `/api/v1/users/admin/${id}/status`,
  accountLogs: '/api/v1/users/admin/audit-logs',
  cleanup: '/api/v1/users/admin/cleanup',
  categories: '/api/v1/categories',
  category: (id: number) => `/api/v1/categories/${id}`,
  categoryStatus: (id: number) => `/api/v1/categories/${id}/status`,
  invoices: '/api/v1/invoices',
  packagesAll: '/api/v1/billing/packages/all',
  packages: '/api/v1/billing/packages',
  package: (id: number) => `/api/v1/billing/packages/${id}`,
  moderationLogs: '/api/v1/moderation/audit-logs',
  reportStats: '/api/v1/moderation/reports/stats',
  listings: '/api/v1/listings',
  listingStats: '/api/v1/listings/admin/stats',
  listingLogs: '/api/v1/listings/admin/moderation-logs',
  moderate: (id: number) => `/api/v1/listings/${id}/moderate`,
  listingViews: '/api/v1/interactions/listing-stats',
} as const;

export type ResourceKey = 'users' | 'staff' | 'categories' | 'invoices' | 'packages' | 'moderationLogs' | 'accountLogs' | 'listingLogs' | 'listingStats' | 'reportStats';

export interface AdminData {
  users: AdminUserRow[];
  staff: AdminUserRow[];
  categories: AdminCategoryRow[];
  invoices: AdminInvoiceRow[];
  packages: AdminPackageRow[];
  moderationLogs: AdminAuditLogRow[];
  accountLogs: AccountAuditLogRow[];
  listingLogs: ListingLogRow[];
  listingStats: ListingStats | null;
  reportStats: ReportStats | null;
}

const EMPTY: AdminData = {
  users: [], staff: [], categories: [], invoices: [], packages: [], moderationLogs: [], accountLogs: [], listingLogs: [], listingStats: null, reportStats: null,
};

/** Số hoá đơn tải về để tính ở trình duyệt. */
export const INVOICE_LIMIT = 500;

const loaders: Record<ResourceKey, (days: number) => Promise<Partial<AdminData>>> = {
  users: async () => ({ users: await list<AdminUserRow>(ADMIN_API.users) }),
  staff: async () => ({ staff: await list<AdminUserRow>(ADMIN_API.staff) }),
  categories: async () => ({ categories: await list<AdminCategoryRow>(ADMIN_API.categories, { includeInactive: true }) }),
  // shortcut: chỉ tải 500 hoá đơn mới nhất; quá 500 hoá đơn trong kỳ thì số Tổng quan bị thiếu, cần API thống kê hoá đơn ở billing-service.
  invoices: async () => ({ invoices: await list<AdminInvoiceRow>(ADMIN_API.invoices, { page: 0, size: INVOICE_LIMIT, sort: 'createdAt,desc' }) }),
  packages: async () => ({ packages: await list<AdminPackageRow>(ADMIN_API.packagesAll, { page: 0, size: 100 }) }),
  moderationLogs: async () => ({ moderationLogs: await list<AdminAuditLogRow>(ADMIN_API.moderationLogs, { page: 0, size: 200 }) }),
  accountLogs: async () => ({ accountLogs: await list<AccountAuditLogRow>(ADMIN_API.accountLogs) }),
  listingLogs: async () => ({ listingLogs: await list<ListingLogRow>(ADMIN_API.listingLogs, { page: 0, size: 200 }) }),
  listingStats: async (days) => ({ listingStats: await one<ListingStats>(ADMIN_API.listingStats, { days }) }),
  reportStats: async (days) => ({ reportStats: await one<ReportStats>(ADMIN_API.reportStats, { days }) }),
};

const ALL_KEYS = Object.keys(loaders) as ResourceKey[];

export function useAdminData(initialDays = 14) {
  const [data, setData] = useState<AdminData>(EMPTY);
  const [loading, setLoading] = useState<Set<ResourceKey>>(new Set());
  const [errors, setErrors] = useState<Partial<Record<ResourceKey, string>>>({});
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const daysRef = useRef(initialDays);
  // Đổi khoảng ngày liên tục: chỉ nhận kết quả của lần gọi mới nhất cho mỗi nguồn.
  const seq = useRef<Partial<Record<ResourceKey, number>>>({});

  /** days: khoảng ngày cho số liệu thống kê; bỏ trống thì giữ khoảng đang xem. */
  const reload = useCallback(async (keys: ResourceKey[] = ALL_KEYS, days?: number) => {
    if (days) daysRef.current = days;
    const mine = keys.map((k) => (seq.current[k] = (seq.current[k] || 0) + 1));
    setLoading((prev) => new Set([...prev, ...keys]));
    const results = await Promise.allSettled(keys.map((k) => loaders[k](daysRef.current)));
    const fresh = keys.filter((k, i) => seq.current[k] === mine[i]);
    const patch: Partial<AdminData> = {};
    const errs: Partial<Record<ResourceKey, string>> = {};
    results.forEach((r, i) => {
      if (seq.current[keys[i]] !== mine[i]) return;
      if (r.status === 'fulfilled') Object.assign(patch, r.value);
      else errs[keys[i]] = errorText(r.reason);
    });
    setData((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      fresh.forEach((k) => { delete next[k]; });
      return { ...next, ...errs };
    });
    setLoading((prev) => {
      const next = new Set(prev);
      fresh.forEach((k) => next.delete(k));
      return next;
    });
    setLastSynced(new Date());
  }, []);

  /** Optimistic/local row replacement after a successful mutation. */
  const patch = useCallback(<K extends keyof AdminData>(key: K, updater: (prev: AdminData[K]) => AdminData[K]) => {
    setData((prev) => ({ ...prev, [key]: updater(prev[key]) }));
  }, []);

  const isLoading = (...keys: ResourceKey[]) => keys.some((k) => loading.has(k));

  return { data, reload, patch, isLoading, errors, lastSynced, anyLoading: loading.size > 0 };
}

export type AdminDataApi = ReturnType<typeof useAdminData>;
