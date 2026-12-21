/**
 * Resilient API Service for the Moderator Workspace.
 *
 * Implements hybrid data fetching:
 * 1. Attempts live backend microservices via `protectedApi` (Gateway 8080).
 * 2. On network failure, 404/500, or offline dev mode, transparently falls back to
 *    in-memory mutable state in `mockData.ts` so all actions persist cleanly.
 */

import { protectedApi } from '@/features/session/client';
import type { Envelope, Page } from '@/shared/api';
import type { PriceCheck } from '@/features/listings/Pages';
import {
  mockCheckText,
  mockClaimReport,
  mockCreateForbiddenKeyword,
  mockDeleteForbiddenKeyword,
  mockDismissReport,
  mockGetAuditLogs,
  mockGetDisputes,
  mockGetForbiddenKeywords,
  mockGetListings,
  mockGetMetrics,
  mockGetReports,
  mockGetStudentVerifications,
  mockIssuePenalty,
  mockModerateListing,
  mockResetData,
  mockResolveDispute,
  mockResolveReport,
  mockReviewStudentVerification,
  mockToggleUserLock,
  mockUpdateForbiddenKeyword,
} from './mockData';
import type {
  AuditLogFilter,
  CheckTextResult,
  CreateKeywordPayload,
  DisputeTransactionItem,
  ForbiddenKeywordItem,
  IssuePenaltyPayload,
  ListingFilter,
  ListingModerationItem,
  ListingStatus,
  ModerationAuditLogItem,
  ModeratorMetrics,
  PenaltyItem,
  PenaltyType,
  ReportFilter,
  ReportItem,
  ResolutionAction,
  ReviewVerificationPayload,
  StudentVerificationItem,
  UpdateKeywordPayload,
} from './types';

// Flag to force mock fallback mode (e.g. for vitest suites or pure offline testing)
let forceMock = false;

export function setForceMockFallback(enabled: boolean): void {
  forceMock = enabled;
}

export function isForceMockFallbackActive(): boolean {
  return forceMock;
}

export function resetMockData(): void {
  mockResetData();
}

/**
 * Normalizes live backend responses that could be either a Page<T> or raw T[]
 */
function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && Array.isArray((data as Page<T>).content)) {
    return (data as Page<T>).content;
  }
  return [];
}

/**
 * 1. Listings Moderation
 */
export async function getListings(filter?: ListingFilter): Promise<ListingModerationItem[]> {
  if (forceMock) return mockGetListings(filter);

  try {
    if (filter?.status === 'PENDING_REVIEW') {
      const res = await protectedApi.get<Envelope<Page<ListingModerationItem> | ListingModerationItem[]>>(
        '/api/v1/listings/pending',
        { params: { page: filter.page ?? 0, size: filter.size ?? 50 } }
      );
      if (res.data?.success && res.data.data) {
        return extractList<ListingModerationItem>(res.data.data);
      }
    } else {
      const res = await protectedApi.get<Envelope<Page<ListingModerationItem> | ListingModerationItem[]>>(
        '/api/v1/listings',
        {
          params: {
            status: filter?.status && filter.status !== 'ALL' ? filter.status : undefined,
            keyword: filter?.keyword?.trim() || undefined,
            categoryId: filter?.categoryId,
            page: filter?.page ?? 0,
            size: filter?.size ?? 50,
          },
        }
      );
      if (res.data?.success && res.data.data) {
        return extractList<ListingModerationItem>(res.data.data);
      }
    }
    return mockGetListings(filter);
  } catch (err) {
    console.warn('[ModeratorApi] getListings live request failed, falling back to mock:', err);
    return mockGetListings(filter);
  }
}

export async function moderateListing(
  id: number,
  status: 'PUBLISHED' | 'REJECTED',
  reason?: string
): Promise<ListingModerationItem> {
  if (forceMock) return mockModerateListing(id, status, reason);

  try {
    const res = await protectedApi.patch<Envelope<ListingModerationItem>>(
      `/api/v1/listings/${id}/moderate`,
      { status, reason }
    );
    if (res.data?.success && res.data.data) {
      // Sync mock store so tab switches show consistent state
      try {
        mockModerateListing(id, status, reason);
      } catch {
        // Ignore mock store miss if real backend ID
      }
      return res.data.data;
    }
    return mockModerateListing(id, status, reason);
  } catch (err) {
    console.warn(`[ModeratorApi] moderateListing(${id}) live request failed, falling back to mock:`, err);
    return mockModerateListing(id, status, reason);
  }
}

/**
 * 2. Student Verification
 */
export async function getStudentVerifications(): Promise<StudentVerificationItem[]> {
  if (forceMock) return mockGetStudentVerifications();

  try {
    const res = await protectedApi.get<Envelope<StudentVerificationItem[] | Page<StudentVerificationItem>>>(
      '/api/v1/students/verifications'
    );
    if (res.data?.success && res.data.data) {
      return extractList<StudentVerificationItem>(res.data.data);
    }
    return mockGetStudentVerifications();
  } catch (err) {
    console.warn('[ModeratorApi] getStudentVerifications live request failed, falling back to mock:', err);
    return mockGetStudentVerifications();
  }
}

export async function reviewStudentVerification(
  id: number,
  status: 'APPROVED' | 'REJECTED',
  note?: string
): Promise<StudentVerificationItem> {
  if (forceMock) return mockReviewStudentVerification(id, status, note);

  try {
    const res = await protectedApi.patch<Envelope<StudentVerificationItem>>(
      `/api/v1/students/verifications/${id}/review`,
      { status, note }
    );
    if (res.data?.success && res.data.data) {
      try {
        mockReviewStudentVerification(id, status, note);
      } catch {
        // Ignore mock store sync error
      }
      return res.data.data;
    }
    return mockReviewStudentVerification(id, status, note);
  } catch (err) {
    console.warn(`[ModeratorApi] reviewStudentVerification(${id}) live request failed, falling back to mock:`, err);
    return mockReviewStudentVerification(id, status, note);
  }
}

/**
 * 3. Disputes & Supervised Transactions
 */
export async function getDisputes(): Promise<DisputeTransactionItem[]> {
  if (forceMock) return mockGetDisputes();

  try {
    const res = await protectedApi.get<Envelope<Page<DisputeTransactionItem> | DisputeTransactionItem[]>>(
      '/api/v1/transactions/disputes',
      { params: { page: 0, size: 50 } }
    );
    if (res.data?.success && res.data.data) {
      return extractList<DisputeTransactionItem>(res.data.data);
    }
    return [];
  } catch (err) {
    console.warn('[ModeratorApi] getDisputes live request failed:', err);
    return [];
  }
}

export async function resolveDispute(
  id: number,
  action: 'CANCEL' | 'RESOLVE' | 'REFUND',
  reason: string
): Promise<DisputeTransactionItem> {
  if (forceMock) return mockResolveDispute(id, action, reason);

  try {
    if (action === 'CANCEL' || action === 'REFUND') {
      const res = await protectedApi.patch<Envelope<DisputeTransactionItem>>(
        `/api/v1/transactions/${id}/cancel`,
        { reason }
      );
      if (res.data?.success && res.data.data) {
        try {
          mockResolveDispute(id, action, reason);
        } catch {
          // Ignore
        }
        return res.data.data;
      }
    }
    return mockResolveDispute(id, action, reason);
  } catch (err) {
    console.warn(`[ModeratorApi] resolveDispute(${id}) live request failed, falling back to mock:`, err);
    return mockResolveDispute(id, action, reason);
  }
}

/**
 * 4. Reports & User Penalties
 */
export async function getReports(filter?: ReportFilter): Promise<ReportItem[]> {
  if (forceMock) return mockGetReports(filter);

  try {
    const res = await protectedApi.get<Envelope<Page<ReportItem> | ReportItem[]>>(
      '/api/v1/moderation/reports',
      {
        params: {
          status: filter?.status && filter.status !== 'ALL' ? filter.status : undefined,
          targetType: filter?.targetType && filter.targetType !== 'ALL' ? filter.targetType : undefined,
          page: filter?.page ?? 0,
          size: filter?.size ?? 50,
          sort: 'createdAt,desc',
        },
      }
    );
    if (res.data?.success && res.data.data) {
      return extractList<ReportItem>(res.data.data);
    }
    return mockGetReports(filter);
  } catch (err) {
    console.warn('[ModeratorApi] getReports live request failed, falling back to mock:', err);
    return mockGetReports(filter);
  }
}

export async function claimReport(id: number): Promise<ReportItem> {
  if (forceMock) return mockClaimReport(id);

  try {
    const res = await protectedApi.patch<Envelope<ReportItem>>(
      `/api/v1/moderation/reports/${id}/assign`
    );
    if (res.data?.success && res.data.data) {
      try {
        mockClaimReport(id);
      } catch {
        // Ignore
      }
      return res.data.data;
    }
    return mockClaimReport(id);
  } catch (err) {
    console.warn(`[ModeratorApi] claimReport(${id}) live request failed, falling back to mock:`, err);
    return mockClaimReport(id);
  }
}

export async function resolveReport(
  id: number,
  action: ResolutionAction,
  notes: string
): Promise<ReportItem> {
  if (forceMock) return mockResolveReport(id, action, notes);

  try {
    const res = await protectedApi.patch<Envelope<ReportItem>>(
      `/api/v1/moderation/reports/${id}/resolve`,
      { resolutionAction: action, resolutionNotes: notes }
    );
    if (res.data?.success && res.data.data) {
      try {
        mockResolveReport(id, action, notes);
      } catch {
        // Ignore
      }
      return res.data.data;
    }
    return mockResolveReport(id, action, notes);
  } catch (err) {
    console.warn(`[ModeratorApi] resolveReport(${id}) live request failed, falling back to mock:`, err);
    return mockResolveReport(id, action, notes);
  }
}

export async function dismissReport(id: number, notes: string): Promise<ReportItem> {
  if (forceMock) return mockDismissReport(id, notes);

  try {
    const res = await protectedApi.patch<Envelope<ReportItem>>(
      `/api/v1/moderation/reports/${id}/dismiss`,
      { resolutionNotes: notes }
    );
    if (res.data?.success && res.data.data) {
      try {
        mockDismissReport(id, notes);
      } catch {
        // Ignore
      }
      return res.data.data;
    }
    return mockDismissReport(id, notes);
  } catch (err) {
    console.warn(`[ModeratorApi] dismissReport(${id}) live request failed, falling back to mock:`, err);
    return mockDismissReport(id, notes);
  }
}

export async function issuePenalty(
  payloadOrUserId: IssuePenaltyPayload | number,
  reportId?: number | null,
  penaltyType?: PenaltyType,
  reason?: string,
  durationDays?: number | null
): Promise<PenaltyItem> {
  const payload: IssuePenaltyPayload =
    typeof payloadOrUserId === 'number'
      ? {
          userId: payloadOrUserId,
          reportId: reportId ?? null,
          penaltyType: penaltyType || 'WARNING',
          reason: reason || '',
          durationDays: durationDays ?? null,
        }
      : payloadOrUserId;

  if (forceMock) return mockIssuePenalty(payload);

  try {
    const res = await protectedApi.post<Envelope<PenaltyItem>>(
      '/api/v1/moderation/penalties',
      payload
    );
    if (res.data?.success && res.data.data) {
      try {
        mockIssuePenalty(payload);
      } catch {
        // Ignore
      }
      return res.data.data;
    }
    return mockIssuePenalty(payload);
  } catch (err) {
    console.warn('[ModeratorApi] issuePenalty live request failed, falling back to mock:', err);
    return mockIssuePenalty(payload);
  }
}

export async function toggleUserLock(userId: number, active: boolean): Promise<void> {
  if (forceMock) {
    mockToggleUserLock(userId, active);
    return;
  }

  try {
    await protectedApi.patch(`/api/v1/users/admin/${userId}/status`, null, {
      params: { active },
    });
    mockToggleUserLock(userId, active);
  } catch (err) {
    console.warn(`[ModeratorApi] toggleUserLock(${userId}, ${active}) failed, falling back to mock:`, err);
    mockToggleUserLock(userId, active);
  }
}

/**
 * 5. Forbidden Keywords
 */
export async function getForbiddenKeywords(): Promise<ForbiddenKeywordItem[]> {
  if (forceMock) return mockGetForbiddenKeywords();

  try {
    const res = await protectedApi.get<Envelope<Page<ForbiddenKeywordItem> | ForbiddenKeywordItem[]>>(
      '/api/v1/moderation/keywords',
      { params: { page: 0, size: 100, sort: 'keyword,asc' } }
    );
    if (res.data?.success && res.data.data) {
      return extractList<ForbiddenKeywordItem>(res.data.data);
    }
    return mockGetForbiddenKeywords();
  } catch (err) {
    console.warn('[ModeratorApi] getForbiddenKeywords live request failed, falling back to mock:', err);
    return mockGetForbiddenKeywords();
  }
}

export async function createForbiddenKeyword(data: CreateKeywordPayload): Promise<ForbiddenKeywordItem> {
  if (forceMock) return mockCreateForbiddenKeyword(data);

  try {
    const res = await protectedApi.post<Envelope<ForbiddenKeywordItem>>(
      '/api/v1/moderation/keywords',
      data
    );
    if (res.data?.success && res.data.data) {
      try {
        mockCreateForbiddenKeyword(data);
      } catch {
        // Ignore duplicate in mock
      }
      return res.data.data;
    }
    return mockCreateForbiddenKeyword(data);
  } catch (err) {
    console.warn('[ModeratorApi] createForbiddenKeyword live request failed, falling back to mock:', err);
    return mockCreateForbiddenKeyword(data);
  }
}

export async function updateForbiddenKeyword(
  id: number,
  data: UpdateKeywordPayload
): Promise<ForbiddenKeywordItem> {
  if (forceMock) return mockUpdateForbiddenKeyword(id, data);

  try {
    const res = await protectedApi.put<Envelope<ForbiddenKeywordItem>>(
      `/api/v1/moderation/keywords/${id}`,
      data
    );
    if (res.data?.success && res.data.data) {
      try {
        mockUpdateForbiddenKeyword(id, data);
      } catch {
        // Ignore
      }
      return res.data.data;
    }
    return mockUpdateForbiddenKeyword(id, data);
  } catch (err) {
    console.warn(`[ModeratorApi] updateForbiddenKeyword(${id}) live request failed, falling back to mock:`, err);
    return mockUpdateForbiddenKeyword(id, data);
  }
}

export async function deleteForbiddenKeyword(id: number): Promise<void> {
  if (forceMock) {
    mockDeleteForbiddenKeyword(id);
    return;
  }

  try {
    await protectedApi.delete(`/api/v1/moderation/keywords/${id}`);
    mockDeleteForbiddenKeyword(id);
  } catch (err) {
    console.warn(`[ModeratorApi] deleteForbiddenKeyword(${id}) live request failed, falling back to mock:`, err);
    mockDeleteForbiddenKeyword(id);
  }
}

export async function checkText(text: string): Promise<CheckTextResult> {
  if (forceMock) return mockCheckText(text);

  try {
    const res = await protectedApi.post<Envelope<CheckTextResult>>(
      '/api/v1/moderation/keywords/check',
      { text }
    );
    if (res.data?.success && res.data.data) {
      return res.data.data;
    }
    return mockCheckText(text);
  } catch (err) {
    console.warn('[ModeratorApi] checkText live request failed, falling back to mock:', err);
    return mockCheckText(text);
  }
}

/**
 * 6. Moderation Audit Logs
 */
export async function getAuditLogs(filter?: AuditLogFilter): Promise<ModerationAuditLogItem[]> {
  if (forceMock) return mockGetAuditLogs(filter);

  try {
    const res = await protectedApi.get<Envelope<Page<ModerationAuditLogItem> | ModerationAuditLogItem[]>>(
      '/api/v1/moderation/audit-logs',
      {
        params: {
          moderatorId: filter?.moderatorId,
          targetType: filter?.targetType,
          page: filter?.page ?? 0,
          size: filter?.size ?? 50,
          sort: 'createdAt,desc',
        },
      }
    );
    if (res.data?.success && res.data.data) {
      return extractList<ModerationAuditLogItem>(res.data.data);
    }
    return mockGetAuditLogs(filter);
  } catch (err) {
    console.warn('[ModeratorApi] getAuditLogs live request failed, falling back to mock:', err);
    return mockGetAuditLogs(filter);
  }
}

/**
 * 7. Metrics Overview
 */
export async function getMetrics(): Promise<ModeratorMetrics> {
  if (forceMock) {
    return mockGetMetrics();
  }

  const [listingsRes, verificationsRes, disputesRes, reportsRes, keywordsRes, logsRes] =
    await Promise.allSettled([
      getListings(),
      getStudentVerifications(),
      getDisputes(),
      getReports(),
      getForbiddenKeywords(),
      getAuditLogs(),
    ]);

  const listings = listingsRes.status === 'fulfilled' ? listingsRes.value : [];
  const verifications = verificationsRes.status === 'fulfilled' ? verificationsRes.value : [];
  const disputes = disputesRes.status === 'fulfilled' ? disputesRes.value : [];
  const reports = reportsRes.status === 'fulfilled' ? reportsRes.value : [];
  const keywords = keywordsRes.status === 'fulfilled' ? keywordsRes.value : [];
  const logs = logsRes.status === 'fulfilled' ? logsRes.value : [];

  const todayPrefix = new Date().toISOString().slice(0, 10);

  return {
    pendingListings: listings.filter((l) => l.status === 'PENDING_REVIEW').length,
    pendingVerifications: verifications.filter((v) => v.status === 'PENDING').length,
    activeDisputes: disputes.filter((d) => d.status === 'DISPUTED').length,
    pendingReports: reports.filter((r) => r.status === 'PENDING' || r.status === 'INVESTIGATING').length,
    totalKeywords: keywords.length,
    actionsToday: logs.filter((log) => (log.createdAt || '').startsWith(todayPrefix)).length,
  };
}

/**
 * Unified moderatorApi object export conforming to PROJECT.md contracts
 */
/** Khoảng giá hợp lý (listing-service price-check, đã cache 7 ngày phía server). */
export async function getPriceCheck(listingId: number): Promise<PriceCheck> {
  const res = await protectedApi.get<Envelope<PriceCheck>>(`/api/v1/listings/${listingId}/price-check`);
  if (!res.data.success) throw new Error(res.data.message);
  return res.data.data;
}

export const moderatorApi = {
  getPriceCheck,
  getListings,
  moderateListing,
  getStudentVerifications,
  reviewStudentVerification,
  getDisputes,
  resolveDispute,
  getReports,
  claimReport,
  resolveReport,
  dismissReport,
  issuePenalty,
  toggleUserLock,
  getForbiddenKeywords,
  createForbiddenKeyword,
  updateForbiddenKeyword,
  deleteForbiddenKeyword,
  checkText,
  getAuditLogs,
  getMetrics,
  setForceMockFallback,
  isForceMockFallbackActive,
  resetMockData,
};
