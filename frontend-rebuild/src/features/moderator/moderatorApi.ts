/**
 * API của trang kiểm duyệt. Lỗi mạng hoặc bị từ chối đều ném ra để giao diện báo lỗi và giữ nguyên mục đang xem:
 * không có dữ liệu giả, không báo thành công khi server chưa đổi gì.
 */
import { protectedApi } from '@/features/session/client';
import type { Envelope } from '@/shared/api';
import type { PriceCheck } from '@/features/listings/Pages';
import { extractList } from '@/features/admin/useAdminData';
import type {
  CheckTextResult, Deal, Keyword, KeywordPayload, ModListing, Penalty, ReportItem, ResolutionAction, Slice,
} from './types';

function data<T>(res: { data: Envelope<T> }): T {
  if (!res.data?.success) throw new Error(res.data?.message || 'Máy chủ từ chối yêu cầu.');
  return res.data.data;
}

function slice<T>(raw: unknown): Slice<T> {
  const items = extractList<T>(raw);
  const total = raw && typeof raw === 'object' && 'totalElements' in raw ? Number((raw as { totalElements: number }).totalElements) : items.length;
  return { items, total };
}

export const QUEUE_SIZE = 50;

/** Tin theo trạng thái. Hàng chờ: cũ nhất lên đầu; việc đã xong: mới nhất lên đầu. */
export async function getListings(status: 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED', size = QUEUE_SIZE): Promise<Slice<ModListing>> {
  const pending = status === 'PENDING_REVIEW';
  const res = await protectedApi.get<Envelope<unknown>>('/api/v1/listings', {
    params: { status, sortBy: pending ? 'createdAt' : 'updatedAt', sortDir: pending ? 'ASC' : 'DESC', page: 0, size },
  });
  return slice<ModListing>(data(res));
}

export async function getListing(id: number): Promise<ModListing> {
  return data(await protectedApi.get<Envelope<ModListing>>(`/api/v1/listings/${id}`));
}

export async function moderateListing(id: number, status: 'PUBLISHED' | 'REJECTED', reason?: string): Promise<ModListing> {
  return data(await protectedApi.patch<Envelope<ModListing>>(`/api/v1/listings/${id}/moderate`, { status, reason }));
}

export async function getPriceCheck(listingId: number): Promise<PriceCheck> {
  return data(await protectedApi.get<Envelope<PriceCheck>>(`/api/v1/listings/${listingId}/price-check`));
}

export async function getPenalties(userId: number): Promise<Penalty[]> {
  return extractList<Penalty>(data(await protectedApi.get<Envelope<unknown>>(`/api/v1/moderation/penalties/user/${userId}`)));
}

// shortcut: tải 100 báo cáo mới nhất mọi trạng thái; nhiều hơn thì báo cáo cũ đã đóng không hiện, cần phân trang theo tab.
export const REPORT_LIMIT = 100;

export async function getReports(): Promise<Slice<ReportItem>> {
  const res = await protectedApi.get<Envelope<unknown>>('/api/v1/moderation/reports', { params: { page: 0, size: REPORT_LIMIT, sort: 'createdAt,desc' } });
  return slice<ReportItem>(data(res));
}

export async function claimReport(id: number): Promise<ReportItem> {
  return data(await protectedApi.patch<Envelope<ReportItem>>(`/api/v1/moderation/reports/${id}/assign`));
}

export async function resolveReport(id: number, action: ResolutionAction, notes: string, banDurationDays?: number): Promise<ReportItem> {
  return data(await protectedApi.patch<Envelope<ReportItem>>(`/api/v1/moderation/reports/${id}/resolve`, { resolutionAction: action, resolutionNotes: notes, banDurationDays }));
}

export async function dismissReport(id: number, notes: string): Promise<ReportItem> {
  return data(await protectedApi.patch<Envelope<ReportItem>>(`/api/v1/moderation/reports/${id}/dismiss`, { resolutionNotes: notes }));
}

/** Tranh chấp đang mở, hoặc đã kết thúc (`resolved`). */
export async function getDisputes(resolved: boolean): Promise<Slice<Deal>> {
  const res = await protectedApi.get<Envelope<unknown>>('/api/v1/transactions/disputes', { params: { page: 0, size: QUEUE_SIZE, resolved } });
  return slice<Deal>(data(res));
}

export async function settleDispute(id: number, reason: string): Promise<Deal> {
  return data(await protectedApi.patch<Envelope<Deal>>(`/api/v1/transactions/${id}/settle`, { reason }));
}

export async function cancelDeal(id: number, reason: string): Promise<Deal> {
  return data(await protectedApi.patch<Envelope<Deal>>(`/api/v1/transactions/${id}/cancel`, { reason }));
}

/** Ghi việc xử lý tranh chấp vào nhật ký kiểm duyệt (transaction-service chỉ ghi diễn biến giao dịch). */
export async function logAction(actionType: string, targetType: string, targetId: number, reason: string): Promise<void> {
  data(await protectedApi.post<Envelope<unknown>>('/api/v1/moderation/audit-logs', { actionType, targetType, targetId, reason }));
}

export async function getKeywords(): Promise<Keyword[]> {
  return extractList<Keyword>(data(await protectedApi.get<Envelope<unknown>>('/api/v1/moderation/keywords', { params: { page: 0, size: 200, sort: 'keyword,asc' } })));
}

export async function createKeyword(body: KeywordPayload): Promise<Keyword> {
  return data(await protectedApi.post<Envelope<Keyword>>('/api/v1/moderation/keywords', body));
}

export async function updateKeyword(id: number, body: Partial<KeywordPayload>): Promise<Keyword> {
  return data(await protectedApi.put<Envelope<Keyword>>(`/api/v1/moderation/keywords/${id}`, body));
}

export async function deleteKeyword(id: number): Promise<void> {
  await protectedApi.delete(`/api/v1/moderation/keywords/${id}`);
}

export async function checkText(text: string): Promise<CheckTextResult> {
  return data(await protectedApi.post<Envelope<CheckTextResult>>('/api/v1/moderation/keywords/check', { text }));
}
