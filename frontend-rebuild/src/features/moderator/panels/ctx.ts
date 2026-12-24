import type { AdminDataApi, ResourceKey } from '@/features/admin/useAdminData';
import type { QueuesApi } from '../useQueues';
import type { Keyword } from '../types';

/** Dữ liệu dùng chung của các màn kiểm duyệt. */
export interface ModCtx {
  queues: QueuesApi;
  /** Người dùng, thống kê, nhật ký: dùng lại nguồn dữ liệu của trang admin. */
  admin: AdminDataApi;
  keywords: Keyword[] | null;
  keywordsError?: string;
  reloadKeywords: () => void;
  setKeywords: (fn: (list: Keyword[]) => Keyword[]) => void;
  /** Sau một thao tác thành công: tải lại số liệu và nhật ký liên quan. */
  afterChange: (keys: ResourceKey[]) => void;
  userId?: number;
}
