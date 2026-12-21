import { useCallback, useState } from 'react';
import { protectedApi } from '@/features/session/client';
import { errorText, type Envelope } from '@/shared/api';
import type {
  AccountAuditLogRow,
  AdminAuditLogRow,
  AdminCategoryRow,
  AdminInvoiceRow,
  AdminPackageRow,
  AdminUserRow,
  PageData,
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

/** Endpoints verified against the backend controllers. */
export const ADMIN_API = {
  users: '/api/v1/users/admin/users',
  staff: '/api/v1/users/admin/staff',
  moderators: '/api/v1/users/admin/moderators',
  userStatus: (id: number) => `/api/v1/users/admin/${id}/status`,
  accountLogs: '/api/v1/users/admin/audit-logs',
  categories: '/api/v1/categories',
  category: (id: number) => `/api/v1/categories/${id}`,
  categoryStatus: (id: number) => `/api/v1/categories/${id}/status`,
  invoices: '/api/v1/invoices',
  packagesAll: '/api/v1/billing/packages/all',
  packages: '/api/v1/billing/packages',
  package: (id: number) => `/api/v1/billing/packages/${id}`,
  moderationLogs: '/api/v1/moderation/audit-logs',
  listings: '/api/v1/listings',
} as const;

export type ResourceKey = 'users' | 'categories' | 'invoices' | 'packages' | 'moderationLogs' | 'accountLogs' | 'listings';

export interface AdminData {
  users: AdminUserRow[];
  categories: AdminCategoryRow[];
  invoices: AdminInvoiceRow[];
  packages: AdminPackageRow[];
  moderationLogs: AdminAuditLogRow[];
  accountLogs: AccountAuditLogRow[];
  totalListings: number;
}

const EMPTY: AdminData = {
  users: [], categories: [], invoices: [], packages: [], moderationLogs: [], accountLogs: [], totalListings: 0,
};

const loaders: Record<ResourceKey, () => Promise<Partial<AdminData>>> = {
  users: async () => ({ users: await list<AdminUserRow>(ADMIN_API.users) }),
  categories: async () => ({ categories: await list<AdminCategoryRow>(ADMIN_API.categories, { includeInactive: true }) }),
  invoices: async () => ({ invoices: await list<AdminInvoiceRow>(ADMIN_API.invoices, { page: 0, size: 500, sort: 'createdAt,desc' }) }),
  packages: async () => ({ packages: await list<AdminPackageRow>(ADMIN_API.packagesAll, { page: 0, size: 100 }) }),
  moderationLogs: async () => ({ moderationLogs: await list<AdminAuditLogRow>(ADMIN_API.moderationLogs, { page: 0, size: 200 }) }),
  accountLogs: async () => ({ accountLogs: await list<AccountAuditLogRow>(ADMIN_API.accountLogs) }),
  listings: async () => {
    const res = await protectedApi.get<Envelope<PageData<unknown>>>(ADMIN_API.listings, { params: { page: 0, size: 1 } });
    return { totalListings: res.data?.data?.totalElements ?? 0 };
  },
};

const ALL_KEYS = Object.keys(loaders) as ResourceKey[];

export function useAdminData() {
  const [data, setData] = useState<AdminData>(EMPTY);
  const [loading, setLoading] = useState<Set<ResourceKey>>(new Set());
  const [errors, setErrors] = useState<Partial<Record<ResourceKey, string>>>({});
  const [lastSynced, setLastSynced] = useState<Date | null>(null);

  const reload = useCallback(async (keys: ResourceKey[] = ALL_KEYS) => {
    setLoading((prev) => new Set([...prev, ...keys]));
    const results = await Promise.allSettled(keys.map((k) => loaders[k]()));
    const patch: Partial<AdminData> = {};
    const errs: Partial<Record<ResourceKey, string>> = {};
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') Object.assign(patch, r.value);
      else errs[keys[i]] = errorText(r.reason);
    });
    setData((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      keys.forEach((k) => { delete next[k]; });
      return { ...next, ...errs };
    });
    setLoading((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => next.delete(k));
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
