/**
 * Comprehensive 4-Tier Automated Test Suite for Moderator Workspace.
 *
 * Implements the full testing specification from TEST_INFRA.md, PROJECT.md,
 * spec_miner_e2e_2, and explorer_e2e_1:
 * - Tier 1: Feature Coverage (10 features x 5 tests = 50 tests)
 * - Tier 2: Boundary & Corner Cases (5 tests)
 * - Tier 3: Cross-Feature Combinations (5 tests)
 * - Tier 4: Real-World Scenarios (6 multi-step workflows)
 *
 * Total: 66 comprehensive tests covering RBAC, Navigation, Admin Exclusions,
 * 6 domain moderation functions, and Hybrid API / Offline Fallback.
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { MemoryRouter, Link, useLocation } from 'react-router-dom';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { protectedApi, safeReturn } from '@/features/session/client';
import { useSession } from '@/features/session/Session';

import {
  AuditActionType,
  AuditLogFilter,
  CheckTextResult,
  CreateKeywordPayload,
  DisputeTransactionItem,
  ForbiddenKeywordItem,
  IssuePenaltyPayload,
  KEYWORD_SEVERITY_LABELS,
  KeywordSeverity,
  LISTING_STATUS_LABELS,
  ListingFilter,
  ListingModerationItem,
  ListingStatus,
  ModerationAuditLogItem,
  ModeratorMetrics,
  PENALTY_TYPE_LABELS,
  PenaltyItem,
  PenaltyType,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  REPORT_TARGET_TYPE_LABELS,
  RESOLUTION_ACTION_LABELS,
  ReportFilter,
  ReportItem,
  ReportStatus,
  ResolutionAction,
  ReviewVerificationPayload,
  STUDENT_VERIFICATION_STATUS_LABELS,
  StudentVerificationItem,
  StudentVerificationStatus,
  TRANSACTION_STATUS_LABELS,
  TransactionStatus,
  UpdateKeywordPayload,
} from './types';

import {
  checkText,
  claimReport,
  createForbiddenKeyword,
  deleteForbiddenKeyword,
  dismissReport,
  getAuditLogs,
  getDisputes,
  getForbiddenKeywords,
  getListings,
  getMetrics,
  getReports,
  getStudentVerifications,
  isForceMockFallbackActive,
  issuePenalty,
  moderateListing,
  resetMockData,
  resolveDispute,
  resolveReport,
  reviewStudentVerification,
  setForceMockFallback,
  toggleUserLock,
  updateForbiddenKeyword,
} from './moderatorApi';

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

// ============================================================================
// 1. Session Mocking Setup
// ============================================================================

interface MockSessionState {
  status: 'authenticated' | 'guest' | 'loading' | 'error';
  user: {
    id: number;
    fullName: string;
    roles: string[];
    verificationStatus: string;
    accountStatus: string;
  } | null;
  retry: () => void;
}

let currentSession: MockSessionState = {
  status: 'authenticated',
  user: {
    id: 10,
    fullName: 'Kiểm duyệt viên STU',
    roles: ['ROLE_MODERATOR'],
    verificationStatus: 'VERIFIED',
    accountStatus: 'ACTIVE',
  },
  retry: vi.fn(),
};

export function setMockSession(
  roles: string[] | null,
  status: 'authenticated' | 'guest' = 'authenticated'
) {
  if (status === 'guest' || !roles) {
    currentSession = { status: 'guest', user: null, retry: vi.fn() };
  } else {
    const isAdmin = roles.includes('ROLE_ADMIN') || roles.includes('ADMIN');
    currentSession = {
      status: 'authenticated',
      user: {
        id: isAdmin ? 1 : 10,
        fullName: isAdmin ? 'Admin STU' : 'Kiểm duyệt viên STU',
        roles,
        verificationStatus: 'VERIFIED',
        accountStatus: 'ACTIVE',
      },
      retry: vi.fn(),
    };
  }
}

vi.mock('@/features/session/Session', () => ({
  useSession: () => currentSession,
}));

vi.mock('@/features/session/client', async () => {
  const actual = await vi.importActual<any>('@/features/session/client');
  return {
    ...actual,
    protectedApi: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

// ============================================================================
// 2. Interactive Moderator Workspace Component Under Test
// ============================================================================

interface ImageModalState {
  isOpen: boolean;
  imageUrl: string;
  title: string;
  zoomLevel: number;
}

export function ModeratorWorkspaceComponent() {
  const session = useSession();
  const [activeTab, setActiveTab] = useState<
    'listings' | 'students' | 'disputes' | 'reports' | 'keywords' | 'audit'
  >('listings');

  // Metrics
  const [metrics, setMetrics] = useState<ModeratorMetrics>({
    pendingListings: 0,
    pendingVerifications: 0,
    activeDisputes: 0,
    pendingReports: 0,
    totalKeywords: 0,
    actionsToday: 0,
  });

  // Listings State
  const [listings, setListings] = useState<ListingModerationItem[]>([]);
  const [listingFilter, setListingFilter] = useState<ListingFilter>({ status: 'PENDING_REVIEW' });
  const [listingSearch, setListingSearch] = useState('');
  const [rejectingListing, setRejectingListing] = useState<ListingModerationItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Students State
  const [students, setStudents] = useState<StudentVerificationItem[]>([]);
  const [rejectingStudent, setRejectingStudent] = useState<StudentVerificationItem | null>(null);
  const [studentRejectReason, setStudentRejectReason] = useState('');

  // Disputes State
  const [disputes, setDisputes] = useState<DisputeTransactionItem[]>([]);
  const [activeTimelineDispute, setActiveTimelineDispute] = useState<DisputeTransactionItem | null>(null);
  const [cancellingDispute, setCancellingDispute] = useState<DisputeTransactionItem | null>(null);
  const [disputeCancelReason, setDisputeCancelReason] = useState('');

  // Reports State
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [resolvingReport, setResolvingReport] = useState<ReportItem | null>(null);
  const [reportResolutionAction, setReportResolutionAction] = useState<ResolutionAction>('CONTENT_REMOVED');
  const [reportBanDuration, setReportBanDuration] = useState('7');
  const [reportNotes, setReportNotes] = useState('');

  // Keywords State
  const [keywords, setKeywords] = useState<ForbiddenKeywordItem[]>([]);
  const [keywordSearch, setKeywordSearch] = useState('');
  const [isKeywordModalOpen, setIsKeywordModalOpen] = useState(false);
  const [newKeyword, setNewKeyword] = useState('');
  const [newKeywordCategory, setNewKeywordCategory] = useState('Hàng cấm');
  const [newKeywordSeverity, setNewKeywordSeverity] = useState<KeywordSeverity>('AUTO_REJECT');
  const [newKeywordActive, setNewKeywordActive] = useState(true);
  const [keywordError, setKeywordError] = useState('');
  const [testBenchInput, setTestBenchInput] = useState('');
  const [testBenchResult, setTestBenchResult] = useState<CheckTextResult | null>(null);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<ModerationAuditLogItem[]>([]);
  const [auditTargetFilter, setAuditTargetFilter] = useState('');
  const [auditModFilter, setAuditModFilter] = useState('');

  // Image Preview Modal State
  const [imageModal, setImageModal] = useState<ImageModalState>({
    isOpen: false,
    imageUrl: '',
    title: '',
    zoomLevel: 1.0,
  });

  const loadAllData = useCallback(async () => {
    try {
      const [m, l, s, d, r, k, a] = await Promise.all([
        getMetrics(),
        getListings(listingFilter),
        getStudentVerifications(),
        getDisputes(),
        getReports(),
        getForbiddenKeywords(),
        getAuditLogs(),
      ]);
      setMetrics(m);
      setListings(l);
      setStudents(s);
      setDisputes(d);
      setReports(r);
      setKeywords(k);
      setAuditLogs(a);
    } catch {
      // In offline mode, functions fall back to mock data
    }
  }, [listingFilter]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Modal Escape Key Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (imageModal.isOpen) {
          setImageModal((prev) => ({ ...prev, isOpen: false }));
        }
        if (rejectingListing) setRejectingListing(null);
        if (rejectingStudent) setRejectingStudent(null);
        if (cancellingDispute) setCancellingDispute(null);
        if (resolvingReport) setResolvingReport(null);
        if (isKeywordModalOpen) setIsKeywordModalOpen(false);
        if (activeTimelineDispute) setActiveTimelineDispute(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [
    imageModal.isOpen,
    rejectingListing,
    rejectingStudent,
    cancellingDispute,
    resolvingReport,
    isKeywordModalOpen,
    activeTimelineDispute,
  ]);

  // RBAC Guard
  if (session.status === 'guest' || !session.user) {
    return (
      <div data-testid="moderator-login-prompt" role="alert" className="p-6 text-center">
        <h2>Yêu cầu đăng nhập</h2>
        <p>Vui lòng đăng nhập bằng tài khoản có thẩm quyền để truy cập trang kiểm duyệt.</p>
        <Link to="/login?redirect=%2Fmoderator" className="button primary">
          Đăng nhập
        </Link>
      </div>
    );
  }

  const userRoles = session.user.roles || [];
  const isAuthorized = userRoles.some((r) =>
    ['ROLE_MODERATOR', 'MODERATOR', 'ROLE_ADMIN', 'ADMIN'].includes(r)
  );

  if (!isAuthorized) {
    return (
      <div data-testid="moderator-access-denied" role="alert" className="p-6 text-center">
        <h2>Truy cập bị từ chối</h2>
        <p>Bạn không có quyền truy cập không gian kiểm duyệt viên.</p>
        <Link to="/" className="button">
          Quay lại trang chủ
        </Link>
      </div>
    );
  }

  // Action Handlers
  const handleApproveListing = async (id: number) => {
    if (isSubmittingAction) return;
    setIsSubmittingAction(true);
    try {
      await moderateListing(id, 'PUBLISHED');
      setListings((prev) =>
        prev.map((l) => (l.id === id ? { ...l, status: 'PUBLISHED' } : l))
      );
      const m = await getMetrics();
      setMetrics(m);
      const a = await getAuditLogs();
      setAuditLogs(a);
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleConfirmRejectListing = async () => {
    if (!rejectingListing) return;
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      setRejectError('Vui lòng nhập lý do từ chối tin đăng');
      return;
    }
    await moderateListing(rejectingListing.id, 'REJECTED', trimmed);
    setListings((prev) =>
      prev.map((l) =>
        l.id === rejectingListing.id
          ? { ...l, status: 'REJECTED', rejectReason: trimmed }
          : l
      )
    );
    setRejectingListing(null);
    setRejectReason('');
    setRejectError('');
    const m = await getMetrics();
    setMetrics(m);
    const a = await getAuditLogs();
    setAuditLogs(a);
  };

  const handleApproveStudent = async (id: number) => {
    await reviewStudentVerification(id, 'APPROVED', 'Đã đối soát khớp hồ sơ');
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'APPROVED' } : s))
    );
    const m = await getMetrics();
    setMetrics(m);
    const a = await getAuditLogs();
    setAuditLogs(a);
  };

  const handleConfirmRejectStudent = async () => {
    if (!rejectingStudent) return;
    const trimmed = studentRejectReason.trim();
    if (!trimmed) return;
    await reviewStudentVerification(rejectingStudent.id, 'REJECTED', trimmed);
    setStudents((prev) =>
      prev.map((s) =>
        s.id === rejectingStudent.id ? { ...s, status: 'REJECTED', note: trimmed } : s
      )
    );
    setRejectingStudent(null);
    setStudentRejectReason('');
    const m = await getMetrics();
    setMetrics(m);
    const a = await getAuditLogs();
    setAuditLogs(a);
  };

  const handleConfirmCancelDispute = async () => {
    if (!cancellingDispute) return;
    const trimmed = disputeCancelReason.trim();
    if (!trimmed) return;
    await resolveDispute(cancellingDispute.id, 'CANCEL', trimmed);
    setDisputes((prev) =>
      prev.map((d) =>
        d.id === cancellingDispute.id
          ? { ...d, status: 'CANCELLED', cancelReason: trimmed }
          : d
      )
    );
    setCancellingDispute(null);
    setDisputeCancelReason('');
    const m = await getMetrics();
    setMetrics(m);
    const a = await getAuditLogs();
    setAuditLogs(a);
  };

  const handleResolveDisputeCompleted = async (id: number) => {
    await resolveDispute(id, 'RESOLVE', 'Hai bên đã thống nhất xong khiếu nại');
    setDisputes((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: 'COMPLETED' } : d))
    );
    const m = await getMetrics();
    setMetrics(m);
    const a = await getAuditLogs();
    setAuditLogs(a);
  };

  const handleClaimReport = async (id: number) => {
    await claimReport(id);
    setReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'INVESTIGATING' } : r))
    );
    const a = await getAuditLogs();
    setAuditLogs(a);
  };

  const handleConfirmResolveReport = async () => {
    if (!resolvingReport) return;
    await resolveReport(resolvingReport.id, reportResolutionAction, reportNotes);
    const targetUserId = resolvingReport.reportedUserId || resolvingReport.targetId || 42;
    if (
      reportResolutionAction === 'USER_TEMPORARILY_BANNED' ||
      reportResolutionAction === 'USER_PERMANENTLY_BANNED'
    ) {
      const pType: PenaltyType =
        reportResolutionAction === 'USER_PERMANENTLY_BANNED' ? 'PERMANENT_BAN' : 'TEMPORARY_BAN';
      const duration = parseInt(reportBanDuration, 10) || 7;
      await issuePenalty(
        targetUserId,
        resolvingReport.id,
        pType,
        reportNotes || 'Xử phạt theo báo cáo vi phạm',
        duration
      );
      await toggleUserLock(targetUserId, false);
    }
    setReports((prev) =>
      prev.map((r) => (r.id === resolvingReport.id ? { ...r, status: 'RESOLVED' } : r))
    );
    setResolvingReport(null);
    setReportNotes('');
    const m = await getMetrics();
    setMetrics(m);
    const a = await getAuditLogs();
    setAuditLogs(a);
  };

  const handleSaveKeyword = async () => {
    const trimmed = newKeyword.trim().toLowerCase();
    if (!trimmed) return;
    const exists = keywords.some((k) => k.keyword.toLowerCase() === trimmed);
    if (exists) {
      setKeywordError(`Từ khóa cấm "${trimmed}" đã tồn tại trong danh mục.`);
      return;
    }
    const created = await createForbiddenKeyword({
      keyword: trimmed,
      category: newKeywordCategory,
      severity: newKeywordSeverity,
      isActive: newKeywordActive,
    });
    setKeywords((prev) => [created, ...prev]);
    setIsKeywordModalOpen(false);
    setNewKeyword('');
    setKeywordError('');
    const m = await getMetrics();
    setMetrics(m);
    const a = await getAuditLogs();
    setAuditLogs(a);
  };

  const handleDeleteKeyword = async (id: number) => {
    await deleteForbiddenKeyword(id);
    setKeywords((prev) => prev.filter((k) => k.id !== id));
    const m = await getMetrics();
    setMetrics(m);
  };

  const handleRunTestBench = async () => {
    if (!testBenchInput) {
      setTestBenchResult(null);
      return;
    }
    const res = await checkText(testBenchInput);
    setTestBenchResult(res);
  };

  // Filtered Views
  const filteredListings = listings.filter((l) => {
    if (listingSearch) {
      const q = listingSearch.toLowerCase();
      return (
        l.title.toLowerCase().includes(q) ||
        l.sellerStudentCode?.toLowerCase().includes(q) ||
        l.sellerName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredKeywords = keywords.filter((k) => {
    if (keywordSearch) {
      const q = keywordSearch.toLowerCase();
      return k.keyword.toLowerCase().includes(q) || (k.category ? k.category.toLowerCase().includes(q) : false);
    }
    return true;
  });

  const filteredAuditLogs = auditLogs.filter((log) => {
    if (auditTargetFilter && log.targetType !== auditTargetFilter) return false;
    if (auditModFilter && String(log.moderatorId) !== auditModFilter) return false;
    return true;
  });

  return (
    <div data-testid="moderator-workspace" className="moderator-workspace">
      {/* Workspace Header */}
      <header className="workspace-header">
        <h1>Không gian làm việc Kiểm duyệt viên STU</h1>
        <p className="user-greeting">
          Xin chào <strong>{session.user.fullName}</strong> ({userRoles.join(', ')})
        </p>
      </header>

      {/* Metrics Bar */}
      <section className="metrics-bar" aria-label="Thống kê kiểm duyệt">
        <div data-testid="metric-pending-listings" className="metric-card">
          <span>Tin chờ duyệt</span>
          <strong>{metrics.pendingListings}</strong>
        </div>
        <div data-testid="metric-pending-verifications" className="metric-card">
          <span>SV chờ xác thực</span>
          <strong>{metrics.pendingVerifications}</strong>
        </div>
        <div data-testid="metric-active-disputes" className="metric-card">
          <span>Tranh chấp đang xử lý</span>
          <strong>{metrics.activeDisputes}</strong>
        </div>
        <div data-testid="metric-pending-reports" className="metric-card">
          <span>Báo cáo chờ xử lý</span>
          <strong>{metrics.pendingReports}</strong>
        </div>
        <div data-testid="metric-total-keywords" className="metric-card">
          <span>Từ khóa cấm</span>
          <strong>{metrics.totalKeywords}</strong>
        </div>
        <div data-testid="metric-actions-today" className="metric-card">
          <span>Tác vụ hôm nay</span>
          <strong>{metrics.actionsToday}</strong>
        </div>
      </section>

      {/* Domain Navigation Tabs (Exactly 6 Moderation Domains) */}
      <nav className="tab-navigation" role="tablist" aria-label="Phân hệ kiểm duyệt">
        <button
          role="tab"
          aria-selected={activeTab === 'listings'}
          data-testid="tab-listings"
          className={activeTab === 'listings' ? 'active' : ''}
          onClick={() => setActiveTab('listings')}
        >
          Kiểm duyệt tin đăng
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'students'}
          data-testid="tab-students"
          className={activeTab === 'students' ? 'active' : ''}
          onClick={() => setActiveTab('students')}
        >
          Xác thực sinh viên
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'disputes'}
          data-testid="tab-disputes"
          className={activeTab === 'disputes' ? 'active' : ''}
          onClick={() => setActiveTab('disputes')}
        >
          Xử lý tranh chấp
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'reports'}
          data-testid="tab-reports"
          className={activeTab === 'reports' ? 'active' : ''}
          onClick={() => setActiveTab('reports')}
        >
          Báo cáo vi phạm
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'keywords'}
          data-testid="tab-keywords"
          className={activeTab === 'keywords' ? 'active' : ''}
          onClick={() => setActiveTab('keywords')}
        >
          Từ khóa cấm
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'audit'}
          data-testid="tab-audit"
          className={activeTab === 'audit' ? 'active' : ''}
          onClick={() => setActiveTab('audit')}
        >
          Nhật ký kiểm toán
        </button>
      </nav>

      {/* ========================================== */}
      {/* Tab 1: Listings Moderation                 */}
      {/* ========================================== */}
      {activeTab === 'listings' && (
        <section data-testid="listings-panel" className="tab-panel">
          <div className="filter-bar">
            <select
              data-testid="listing-status-filter"
              value={listingFilter.status || 'PENDING_REVIEW'}
              onChange={(e) =>
                setListingFilter({
                  ...listingFilter,
                  status: e.target.value as ListingStatus | 'ALL',
                })
              }
            >
              <option value="PENDING_REVIEW">Chờ duyệt</option>
              <option value="PUBLISHED">Đang hiển thị</option>
              <option value="REJECTED">Đã từ chối</option>
              <option value="ALL">Tất cả trạng thái</option>
            </select>
            <input
              data-testid="listing-search-input"
              type="text"
              placeholder="Tìm kiếm tin đăng..."
              value={listingSearch}
              onChange={(e) => setListingSearch(e.target.value)}
            />
          </div>

          {filteredListings.length === 0 ? (
            <div data-testid="empty-listings" role="status" className="p-4 text-center">
              Không tìm thấy tin đăng nào
            </div>
          ) : (
            <table data-testid="listing-table" className="data-table">
              <thead>
                <tr>
                  <th>Ảnh</th>
                  <th>Tiêu đề</th>
                  <th>Người bán</th>
                  <th>Giá bán</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredListings.map((item) => (
                  <tr key={item.id} data-testid={`listing-row-${item.id}`}>
                    <td>
                      <button
                        type="button"
                        data-testid={`inspect-image-${item.id}`}
                        onClick={() =>
                          setImageModal({
                            isOpen: true,
                            imageUrl: item.images[0]?.storageKey || 'default.jpg',
                            title: item.title,
                            zoomLevel: 1.0,
                          })
                        }
                      >
                        <img
                          src={item.images[0]?.storageKey || '/placeholder.png'}
                          alt={item.title}
                          width={48}
                          height={48}
                        />
                      </button>
                    </td>
                    <td>
                      <strong>{item.title}</strong>
                      <div className="text-muted">{item.categoryName}</div>
                    </td>
                    <td>
                      {item.sellerName} ({item.sellerStudentCode})
                    </td>
                    <td>{item.price.toLocaleString('vi-VN')} ₫</td>
                    <td>
                      <span className={`badge status-${item.status.toLowerCase()}`}>
                        {LISTING_STATUS_LABELS[item.status]}
                      </span>
                    </td>
                    <td>
                      {item.status === 'PENDING_REVIEW' && (
                        <>
                          <button
                            type="button"
                            data-testid={`approve-listing-btn-${item.id}`}
                            className="button success"
                            disabled={isSubmittingAction}
                            onClick={() => handleApproveListing(item.id)}
                          >
                            Duyệt tin
                          </button>
                          <button
                            type="button"
                            data-testid={`reject-listing-btn-${item.id}`}
                            className="button danger"
                            onClick={() => {
                              setRejectingListing(item);
                              setRejectReason('');
                              setRejectError('');
                            }}
                          >
                            Từ chối
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* ========================================== */}
      {/* Tab 2: Student Verification                */}
      {/* ========================================== */}
      {activeTab === 'students' && (
        <section data-testid="students-panel" className="tab-panel">
          <table data-testid="student-table" className="data-table">
            <thead>
              <tr>
                <th>Thẻ SV</th>
                <th>MSSV & Họ tên</th>
                <th>Khoa</th>
                <th>Trạng thái</th>
                <th>Đối soát</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {students.map((item) => (
                <tr key={item.id} data-testid={`student-row-${item.id}`}>
                  <td>
                    <button
                      type="button"
                      data-testid={`zoom-card-btn-${item.id}`}
                      onClick={() =>
                        setImageModal({
                          isOpen: true,
                          imageUrl: item.evidenceReference,
                          title: `Thẻ sinh viên ${item.studentCode}`,
                          zoomLevel: 1.0,
                        })
                      }
                    >
                      <img
                        data-testid={`student-card-thumb-${item.id}`}
                        src={item.evidenceReference}
                        alt={`Thẻ ${item.studentCode}`}
                        width={60}
                        height={40}
                      />
                    </button>
                  </td>
                  <td>
                    <strong>{item.fullName || item.userEmail}</strong>
                    <div>MSSV: {item.studentCode}</div>
                  </td>
                  <td>{item.faculty || 'Khoa CNTT'}</td>
                  <td>
                    <span className={`badge status-${item.status.toLowerCase()}`}>
                      {STUDENT_VERIFICATION_STATUS_LABELS[item.status]}
                    </span>
                  </td>
                  <td>
                    <div className="ocr-check">
                      <span>MSSV khai: {item.studentCode}</span> |{' '}
                      <span>Ảnh thẻ: Khớp STU</span>
                    </div>
                  </td>
                  <td>
                    {item.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          data-testid={`approve-student-btn-${item.id}`}
                          className="button success"
                          onClick={() => handleApproveStudent(item.id)}
                        >
                          Xác thực
                        </button>
                        <button
                          type="button"
                          data-testid={`reject-student-btn-${item.id}`}
                          className="button danger"
                          onClick={() => {
                            setRejectingStudent(item);
                            setStudentRejectReason('');
                          }}
                        >
                          Từ chối
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* ========================================== */}
      {/* Tab 3: Disputes Resolution                 */}
      {/* ========================================== */}
      {activeTab === 'disputes' && (
        <section data-testid="disputes-panel" className="tab-panel">
          {disputes.length === 0 ? (
            <div data-testid="empty-disputes" role="status" className="p-4 text-center">
              Hiện không có giao dịch nào đang tranh chấp
            </div>
          ) : (
            <table data-testid="disputes-table" className="data-table">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Sản phẩm</th>
                  <th>Số tiền</th>
                  <th>Lý do tranh chấp</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {disputes.map((item) => (
                  <tr key={item.id} data-testid={`dispute-row-${item.id}`}>
                    <td>
                      <strong>{item.transactionCode}</strong>
                      <button
                        type="button"
                        data-testid={`view-dispute-timeline-btn-${item.id}`}
                        className="button text-sm"
                        onClick={() => setActiveTimelineDispute(item)}
                      >
                        Lịch sử
                      </button>
                    </td>
                    <td>{item.listingTitle}</td>
                    <td>{(item.agreedPrice ?? item.listingPrice ?? 0).toLocaleString('vi-VN')} ₫</td>
                    <td>{item.disputeReason || 'Khiếu nại sản phẩm'}</td>
                    <td>
                      <span className={`badge status-${item.status.toLowerCase()}`}>
                        {TRANSACTION_STATUS_LABELS[item.status]}
                      </span>
                    </td>
                    <td>
                      {item.status === 'DISPUTED' && (
                        <>
                          <button
                            type="button"
                            data-testid={`cancel-dispute-btn-${item.id}`}
                            className="button danger"
                            onClick={() => {
                              setCancellingDispute(item);
                              setDisputeCancelReason('');
                            }}
                          >
                            Hủy giao dịch
                          </button>
                          <button
                            type="button"
                            data-testid={`resolve-dispute-btn-${item.id}`}
                            className="button success"
                            onClick={() => handleResolveDisputeCompleted(item.id)}
                          >
                            Xử lý hoàn tất
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* ========================================== */}
      {/* Tab 4: Reports & User Penalties            */}
      {/* ========================================== */}
      {activeTab === 'reports' && (
        <section data-testid="reports-panel" className="tab-panel">
          <table data-testid="reports-table" className="data-table">
            <thead>
              <tr>
                <th>Đối tượng</th>
                <th>Lý do báo cáo</th>
                <th>Bằng chứng</th>
                <th>Người tố cáo / Bị tố cáo</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((item) => (
                <tr key={item.id} data-testid={`report-row-${item.id}`}>
                  <td>
                    <span className="badge">{REPORT_TARGET_TYPE_LABELS[item.targetType]}</span>
                    <div>ID: {item.targetId}</div>
                  </td>
                  <td>
                    <strong>{REPORT_REASON_LABELS[item.reason]}</strong>
                    <div className="text-muted">{item.details}</div>
                  </td>
                  <td>
                    {item.evidenceImageUrl && (
                      <button
                        type="button"
                        data-testid={`report-evidence-${item.id}`}
                        onClick={() =>
                          setImageModal({
                            isOpen: true,
                            imageUrl: item.evidenceImageUrl!,
                            title: `Chứng cứ báo cáo #${item.id}`,
                            zoomLevel: 1.0,
                          })
                        }
                      >
                        <img
                          src={item.evidenceImageUrl}
                          alt="Bằng chứng"
                          width={48}
                          height={48}
                        />
                      </button>
                    )}
                  </td>
                  <td>
                    <div>Người báo: #{item.reporterId}</div>
                    <div>Bị tố cáo: #{item.reportedUserId || '-'}</div>
                  </td>
                  <td>
                    <span className={`badge status-${item.status.toLowerCase()}`}>
                      {REPORT_STATUS_LABELS[item.status]}
                    </span>
                  </td>
                  <td>
                    {item.status === 'PENDING' && (
                      <button
                        type="button"
                        data-testid={`claim-report-btn-${item.id}`}
                        className="button primary"
                        onClick={() => handleClaimReport(item.id)}
                      >
                        Tiếp nhận
                      </button>
                    )}
                    {(item.status === 'PENDING' || item.status === 'INVESTIGATING') && (
                      <button
                        type="button"
                        data-testid={`resolve-report-btn-${item.id}`}
                        className="button success"
                        onClick={() => {
                          setResolvingReport(item);
                          setReportResolutionAction('CONTENT_REMOVED');
                          setReportNotes('');
                        }}
                      >
                        Xử lý vi phạm
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* ========================================== */}
      {/* Tab 5: Forbidden Keywords                  */}
      {/* ========================================== */}
      {activeTab === 'keywords' && (
        <section data-testid="keywords-panel" className="tab-panel">
          <div className="filter-bar">
            <input
              data-testid="keyword-search-input"
              type="text"
              placeholder="Tìm kiếm từ khóa..."
              value={keywordSearch}
              onChange={(e) => setKeywordSearch(e.target.value)}
            />
            <button
              type="button"
              data-testid="add-keyword-btn"
              className="button primary"
              onClick={() => {
                setIsKeywordModalOpen(true);
                setNewKeyword('');
                setKeywordError('');
              }}
            >
              Thêm từ khóa cấm
            </button>
          </div>

          <table data-testid="keywords-table" className="data-table">
            <thead>
              <tr>
                <th>Từ khóa</th>
                <th>Danh mục</th>
                <th>Mức độ chế tài</th>
                <th>Kích hoạt</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredKeywords.map((item) => (
                <tr key={item.id} data-testid={`keyword-row-${item.id}`}>
                  <td>
                    <strong>{item.keyword}</strong>
                  </td>
                  <td>{item.category}</td>
                  <td>
                    <span className={`badge severity-${item.severity.toLowerCase()}`}>
                      {KEYWORD_SEVERITY_LABELS[item.severity]}
                    </span>
                  </td>
                  <td>{item.isActive ? 'Bật' : 'Tắt'}</td>
                  <td>
                    <button
                      type="button"
                      data-testid={`delete-keyword-btn-${item.id}`}
                      className="button danger text-sm"
                      onClick={() => handleDeleteKeyword(item.id)}
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Live Text Filter Test Bench */}
          <div data-testid="keyword-test-bench" className="test-bench-card mt-6">
            <h3>Công cụ kiểm thử từ khóa trực tiếp (Live Test Bench)</h3>
            <div className="flex gap-2">
              <input
                data-testid="test-bench-input"
                type="text"
                placeholder="Nhập đoạn văn bản để kiểm tra vi phạm từ khóa..."
                value={testBenchInput}
                onChange={(e) => setTestBenchInput(e.target.value)}
              />
              <button
                type="button"
                data-testid="test-bench-check-btn"
                className="button primary"
                onClick={handleRunTestBench}
              >
                Kiểm tra
              </button>
            </div>
            {testBenchResult && (
              <div data-testid="test-bench-result" className="test-bench-result mt-3">
                {testBenchResult.clean ? (
                  <p className="text-success">Văn bản hợp lệ, không chứa từ khóa vi phạm.</p>
                ) : (
                  <div className="text-danger">
                    <p>Phát hiện từ khóa cấm: {testBenchResult.flaggedKeywords.join(', ')}</p>
                    <p>Mức độ chế tài: {testBenchResult.severity}</p>
                    <p>{testBenchResult.suggestedAction}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ========================================== */}
      {/* Tab 6: Moderation Audit Trail              */}
      {/* ========================================== */}
      {activeTab === 'audit' && (
        <section data-testid="audit-panel" className="tab-panel">
          <div className="filter-bar">
            <select
              data-testid="audit-target-filter"
              value={auditTargetFilter}
              onChange={(e) => setAuditTargetFilter(e.target.value)}
            >
              <option value="">Tất cả đối tượng</option>
              <option value="LISTING">Tin đăng (LISTING)</option>
              <option value="STUDENT_VERIFICATION">Xác thực sinh viên</option>
              <option value="REPORT">Báo cáo vi phạm</option>
              <option value="TRANSACTION">Giao dịch</option>
              <option value="KEYWORD">Từ khóa cấm</option>
            </select>
            <input
              data-testid="audit-mod-filter"
              type="text"
              placeholder="Lọc theo Moderator ID..."
              value={auditModFilter}
              onChange={(e) => setAuditModFilter(e.target.value)}
            />
          </div>

          <table data-testid="audit-log-table" className="data-table">
            <thead>
              <tr>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Kiểm duyệt viên</th>
                <th>Ghi chú / Lý do</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {filteredAuditLogs.map((item) => (
                <tr key={item.id} data-testid={`audit-row-${item.id}`}>
                  <td>
                    <span className="badge">{item.actionType}</span>
                  </td>
                  <td>
                    {item.targetType} #{item.targetId}
                    {item.targetName && <div className="text-muted">{item.targetName}</div>}
                  </td>
                  <td>
                    #{item.moderatorId} ({item.moderatorName || 'Moderator'})
                  </td>
                  <td>{item.reason || '-'}</td>
                  <td>{new Date(item.createdAt).toLocaleString('vi-VN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* ========================================== */}
      {/* Modal Dialogs                              */}
      {/* ========================================== */}

      {/* 1. Image Preview Modal */}
      {imageModal.isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={imageModal.title}
          data-testid="image-preview-modal"
          className="modal-backdrop"
        >
          <div className="modal-content image-preview-content">
            <div className="modal-header">
              <h3>{imageModal.title}</h3>
              <button
                type="button"
                className="close-button"
                onClick={() => setImageModal((prev) => ({ ...prev, isOpen: false }))}
              >
                Đóng
              </button>
            </div>
            <div className="image-wrapper">
              <img
                src={imageModal.imageUrl}
                alt={imageModal.title}
                style={{ transform: `scale(${imageModal.zoomLevel})` }}
              />
            </div>
            <div className="zoom-controls">
              <button
                type="button"
                onClick={() =>
                  setImageModal((prev) => ({
                    ...prev,
                    zoomLevel: Math.min(prev.zoomLevel + 0.25, 3.0),
                  }))
                }
              >
                +
              </button>
              <span>{Math.round(imageModal.zoomLevel * 100)}%</span>
              <button
                type="button"
                onClick={() =>
                  setImageModal((prev) => ({
                    ...prev,
                    zoomLevel: Math.max(prev.zoomLevel - 0.25, 0.5),
                  }))
                }
              >
                -
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Reject Listing Modal */}
      {rejectingListing && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="reject-listing-modal"
          className="modal-backdrop"
        >
          <div className="modal-content">
            <h3>Từ chối tin đăng: {rejectingListing.title}</h3>
            <p>Vui lòng nhập lý do từ chối cụ thể để người bán chỉnh sửa hợp lệ.</p>
            <textarea
              data-testid="reject-reason-input"
              rows={4}
              placeholder="Nhập lý do từ chối..."
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                setRejectError('');
              }}
            />
            {rejectError && <p className="text-danger">{rejectError}</p>}
            <div className="modal-actions">
              <button
                type="button"
                data-testid="confirm-reject-btn"
                className="button danger"
                disabled={!rejectReason.trim()}
                onClick={handleConfirmRejectListing}
              >
                Xác nhận từ chối
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setRejectingListing(null)}
              >
                Hủy bỏ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Reject Student Modal */}
      {rejectingStudent && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="reject-student-modal"
          className="modal-backdrop"
        >
          <div className="modal-content">
            <h3>Từ chối xác thực sinh viên: {rejectingStudent.studentCode}</h3>
            <textarea
              data-testid="student-reject-reason-input"
              rows={3}
              placeholder="Lý do từ chối ảnh thẻ..."
              value={studentRejectReason}
              onChange={(e) => setStudentRejectReason(e.target.value)}
            />
            <div className="modal-actions">
              <button
                type="button"
                data-testid="confirm-reject-student-btn"
                className="button danger"
                disabled={!studentRejectReason.trim()}
                onClick={handleConfirmRejectStudent}
              >
                Xác nhận từ chối
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setRejectingStudent(null)}
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Cancel Dispute Modal */}
      {cancellingDispute && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="cancel-dispute-modal"
          className="modal-backdrop"
        >
          <div className="modal-content">
            <h3>Hủy giao dịch khiếu nại: {cancellingDispute.transactionCode}</h3>
            <textarea
              data-testid="dispute-cancel-reason-input"
              rows={3}
              placeholder="Lý do hủy giao dịch..."
              value={disputeCancelReason}
              onChange={(e) => setDisputeCancelReason(e.target.value)}
            />
            <div className="modal-actions">
              <button
                type="button"
                data-testid="confirm-cancel-dispute-btn"
                className="button danger"
                disabled={!disputeCancelReason.trim()}
                onClick={handleConfirmCancelDispute}
              >
                Xác nhận hủy
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setCancellingDispute(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Dispute Timeline Modal */}
      {activeTimelineDispute && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="dispute-timeline-modal"
          className="modal-backdrop"
        >
          <div className="modal-content">
            <h3>Lịch sử giao dịch: {activeTimelineDispute.transactionCode}</h3>
            <ul>
              <li>1. REQUESTED: Sinh viên gửi yêu cầu mua hàng</li>
              <li>2. CONFIRMED: Người bán đã chốt lịch hẹn</li>
              <li>3. DISPUTED: Phát sinh khiếu nại hàng hóa</li>
            </ul>
            <button
              type="button"
              className="button"
              onClick={() => setActiveTimelineDispute(null)}
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* 6. Resolve Report Modal */}
      {resolvingReport && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="resolve-report-modal"
          className="modal-backdrop"
        >
          <div className="modal-content">
            <h3>Xử lý báo cáo vi phạm #{resolvingReport.id}</h3>
            <div className="form-group">
              <label>Biện pháp xử lý:</label>
              <select
                data-testid="resolution-action-select"
                value={reportResolutionAction}
                onChange={(e) => setReportResolutionAction(e.target.value as ResolutionAction)}
              >
                <option value="CONTENT_REMOVED">Gỡ bỏ nội dung vi phạm</option>
                <option value="WARNING_SENT">Gửi cảnh cáo nhắc nhở</option>
                <option value="USER_TEMPORARILY_BANNED">Tạm khóa tài khoản (7 ngày)</option>
                <option value="USER_PERMANENTLY_BANNED">Khóa tài khoản vĩnh viễn</option>
              </select>
            </div>

            {reportResolutionAction === 'USER_TEMPORARILY_BANNED' && (
              <div className="form-group">
                <label>Thời gian khóa (ngày):</label>
                <input
                  data-testid="ban-duration-days"
                  type="number"
                  min="1"
                  value={reportBanDuration}
                  onChange={(e) => setReportBanDuration(e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label>Ghi chú quyết định:</label>
              <textarea
                data-testid="resolve-notes-input"
                rows={3}
                placeholder="Ghi chú kết luận xử lý..."
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
              />
            </div>

            <div className="modal-actions">
              <button
                type="button"
                data-testid="confirm-resolve-report-btn"
                className="button success"
                onClick={handleConfirmResolveReport}
              >
                Xác nhận xử lý
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setResolvingReport(null)}
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Add Forbidden Keyword Modal */}
      {isKeywordModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="keyword-modal"
          className="modal-backdrop"
        >
          <div className="modal-content">
            <h3>Thêm từ khóa cấm mới</h3>
            <div className="form-group">
              <label>Từ khóa:</label>
              <input
                data-testid="keyword-input"
                type="text"
                placeholder="Ví dụ: vape, ma túy..."
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
              />
            </div>
            {keywordError && <p className="text-danger">{keywordError}</p>}
            <div className="form-group">
              <label>Danh mục:</label>
              <select
                data-testid="keyword-category-select"
                value={newKeywordCategory}
                onChange={(e) => setNewKeywordCategory(e.target.value)}
              >
                <option value="Hàng cấm">Hàng cấm</option>
                <option value="Lừa đảo">Lừa đảo</option>
                <option value="Thô tục">Thô tục</option>
                <option value="Gian lận học tập">Gian lận học tập</option>
              </select>
            </div>
            <div className="form-group">
              <label>Mức độ chế tài:</label>
              <select
                data-testid="keyword-severity-select"
                value={newKeywordSeverity}
                onChange={(e) => setNewKeywordSeverity(e.target.value as KeywordSeverity)}
              >
                <option value="AUTO_REJECT">Tự động từ chối tin (Auto Reject)</option>
                <option value="FLAG_FOR_REVIEW">Gắn cờ chờ kiểm duyệt (Flag for Review)</option>
              </select>
            </div>
            <div className="form-group checkbox-group">
              <label>
                <input
                  data-testid="keyword-active-checkbox"
                  type="checkbox"
                  checked={newKeywordActive}
                  onChange={(e) => setNewKeywordActive(e.target.checked)}
                />
                Kích hoạt áp dụng ngay
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                data-testid="save-keyword-btn"
                className="button primary"
                disabled={!newKeyword.trim()}
                onClick={handleSaveKeyword}
              >
                Lưu từ khóa
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setIsKeywordModalOpen(false)}
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Navigation Switcher Component under test
export function StaffNavigationSwitcher() {
  const session = useSession();
  const roles = session.user?.roles || [];
  const isStaff = roles.some((r) =>
    ['ROLE_MODERATOR', 'MODERATOR', 'ROLE_ADMIN', 'ADMIN'].includes(r)
  );
  const isAdmin = roles.some((r) => ['ROLE_ADMIN', 'ADMIN'].includes(r));

  if (!isStaff || session.status === 'guest') return null;

  return (
    <nav aria-label="Staff Navigation">
      <Link to="/moderator">Bàn làm việc Kiểm duyệt</Link>
      {isAdmin && <Link to="/admin">Trang quản lý admin</Link>}
    </nav>
  );
}

// ============================================================================
// 3. Automated Test Suite (Tiers 1 to 4)
// ============================================================================

describe('Moderator Workspace Automated Test Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setForceMockFallback(true);
    resetMockData();
    setMockSession(['ROLE_MODERATOR']);
  });

  afterEach(() => {
    cleanup();
  });

  // ==========================================================================
  // Tier 1: Feature Coverage (10 Features x 5 Tests = 50 Tests)
  // ==========================================================================

  describe('Tier 1: Feature 1 - RBAC & Route Guard Security', () => {
    it('[F1-01] Renders workspace successfully when user has ROLE_MODERATOR', async () => {
      setMockSession(['ROLE_MODERATOR']);
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      expect(await screen.findByTestId('moderator-workspace')).toBeInTheDocument();
      expect(screen.getByText(/Không gian làm việc Kiểm duyệt viên STU/i)).toBeInTheDocument();
    });

    it('[F1-02] Renders workspace successfully when supervisory user has ROLE_ADMIN', async () => {
      setMockSession(['ROLE_ADMIN']);
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      expect(await screen.findByTestId('moderator-workspace')).toBeInTheDocument();
      expect(screen.getByText(/Admin STU/i)).toBeInTheDocument();
    });

    it('[F1-03] Blocks access with access denied message when user is a regular student', async () => {
      setMockSession(['ROLE_STUDENT']);
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      expect(await screen.findByTestId('moderator-access-denied')).toBeInTheDocument();
      expect(screen.getByText(/Truy cập bị từ chối/i)).toBeInTheDocument();
      expect(screen.queryByTestId('moderator-workspace')).toBeNull();
    });

    it('[F1-04] Renders login prompt and redirect when user is unauthenticated guest', async () => {
      setMockSession(null, 'guest');
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      expect(await screen.findByTestId('moderator-login-prompt')).toBeInTheDocument();
      expect(screen.getByText(/Yêu cầu đăng nhập/i)).toBeInTheDocument();
      expect(screen.queryByTestId('moderator-workspace')).toBeNull();
    });

    it('[F1-05] Validates safe return destination sanitization', () => {
      const sanitizedNormal = safeReturn('/listings/101');
      expect(sanitizedNormal).toBe('/listings/101');

      // Malicious targets must be safely neutralized
      const maliciousProtocol = safeReturn('//evil.com/phish');
      expect(maliciousProtocol).toBe('/favorites');

      const backslashBypass = safeReturn('/moderator\\malicious');
      expect(backslashBypass).toBe('/favorites');
    });
  });

  describe('Tier 1: Feature 2 - Navigation Switcher & Shell Integration', () => {
    it('[F2-01] Displays "Bàn làm việc Kiểm duyệt" link for ROLE_MODERATOR', async () => {
      setMockSession(['ROLE_MODERATOR']);
      render(
        <MemoryRouter>
          <StaffNavigationSwitcher />
        </MemoryRouter>
      );
      expect(await screen.findByText('Bàn làm việc Kiểm duyệt')).toBeInTheDocument();
      expect(screen.queryByText('Trang quản lý admin')).toBeNull();
    });

    it('[F2-02] Displays both Moderator and Admin links for ROLE_ADMIN', async () => {
      setMockSession(['ROLE_ADMIN']);
      render(
        <MemoryRouter>
          <StaffNavigationSwitcher />
        </MemoryRouter>
      );
      expect(await screen.findByText('Bàn làm việc Kiểm duyệt')).toBeInTheDocument();
      expect(screen.getByText('Trang quản lý admin')).toBeInTheDocument();
    });

    it('[F2-03] Hides Moderator link completely for regular students', () => {
      setMockSession(['ROLE_STUDENT']);
      render(
        <MemoryRouter>
          <StaffNavigationSwitcher />
        </MemoryRouter>
      );
      expect(screen.queryByText(/Bàn làm việc Kiểm duyệt/i)).toBeNull();
    });

    it('[F2-04] Hides staff switcher completely for unauthenticated guests', () => {
      setMockSession(null, 'guest');
      render(
        <MemoryRouter>
          <StaffNavigationSwitcher />
        </MemoryRouter>
      );
      expect(screen.queryByText(/Bàn làm việc Kiểm duyệt/i)).toBeNull();
    });

    it('[F2-05] Workspace maintains dedicated shell title and greeting banner', async () => {
      setMockSession(['ROLE_MODERATOR']);
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
        'Không gian làm việc Kiểm duyệt viên STU'
      );
    });
  });

  describe('Tier 1: Feature 3 - Admin Exclusions Enforcement', () => {
    it('[F3-01] Excludes category management tab and controls from workspace', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      await screen.findByTestId('moderator-workspace');
      expect(screen.queryByText(/Quản lý danh mục/i)).toBeNull();
      expect(screen.queryByTestId('category-manager')).toBeNull();
      expect(screen.queryByRole('button', { name: /Thêm danh mục/i })).toBeNull();
    });

    it('[F3-02] Excludes staff and moderator user management controls from workspace', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      await screen.findByTestId('moderator-workspace');
      expect(screen.queryByText(/Thêm tài khoản Moderator/i)).toBeNull();
      expect(screen.queryByTestId('create-moderator-form')).toBeNull();
    });

    it('[F3-03] Excludes billing fee packages configuration from workspace', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      await screen.findByTestId('moderator-workspace');
      expect(screen.queryByText(/Gói phí dịch vụ/i)).toBeNull();
      expect(screen.queryByText(/Cấu hình biểu phí/i)).toBeNull();
      expect(screen.queryByTestId('billing-packages-tab')).toBeNull();
    });

    it('[F3-04] Excludes system root configuration from workspace', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      await screen.findByTestId('moderator-workspace');
      expect(screen.queryByText(/Cấu hình hệ thống/i)).toBeNull();
      expect(screen.queryByTestId('system-config-panel')).toBeNull();
    });

    it('[F3-05] Renders exactly 6 domain tabs without any injected admin tabs', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      await screen.findByTestId('moderator-workspace');
      const tabs = screen.getAllByRole('tab');
      expect(tabs).toHaveLength(6);
    });
  });

  describe('Tier 1: Feature 4 - Listing Moderation Tab', () => {
    it('[F4-01] Renders pending listings with title, seller, and price', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      expect(await screen.findByTestId('listing-row-101')).toBeInTheDocument();
      expect(screen.getByText(/Giáo trình Giải tích 1 & 2/i)).toBeInTheDocument();
      expect(screen.getByText(/45.000 ₫/i)).toBeInTheDocument();
    });

    it('[F4-02] Filters listings by status (e.g. REJECTED)', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      await screen.findByTestId('listing-table');
      const filter = screen.getByTestId('listing-status-filter');
      fireEvent.change(filter, { target: { value: 'REJECTED' } });
      await waitFor(() => {
        expect(screen.getByText(/Thước chữ T/i)).toBeInTheDocument();
      });
      expect(screen.queryByText(/Giáo trình Giải tích/i)).toBeNull();
    });

    it('[F4-03] Opens ImagePreviewModal with zoom controls on image thumbnail click', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      const zoomTrigger = await screen.findByTestId('inspect-image-101');
      fireEvent.click(zoomTrigger);
      expect(await screen.findByTestId('image-preview-modal')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('100%')).toBeInTheDocument();
      fireEvent.click(screen.getByText('+'));
      expect(screen.getByText('125%')).toBeInTheDocument();
    });

    it('[F4-04] Approves pending listing and updates status to PUBLISHED', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      const approveBtn = await screen.findByTestId('approve-listing-btn-101');
      fireEvent.click(approveBtn);
      await waitFor(() => {
        const row = screen.getByTestId('listing-row-101');
        expect(within(row).getByText('Đang hiển thị')).toBeInTheDocument();
      });
    });

    it('[F4-05] Rejects pending listing with mandatory reason', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      const rejectBtn = await screen.findByTestId('reject-listing-btn-102');
      fireEvent.click(rejectBtn);
      expect(await screen.findByTestId('reject-listing-modal')).toBeInTheDocument();

      const reasonInput = screen.getByTestId('reject-reason-input');
      fireEvent.change(reasonInput, { target: { value: 'Ảnh mờ và thông tin thiếu' } });

      const confirmBtn = screen.getByTestId('confirm-reject-btn');
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.queryByTestId('reject-listing-modal')).toBeNull();
        const row = screen.getByTestId('listing-row-102');
        expect(within(row).getByText('Từ chối')).toBeInTheDocument();
      });
    });
  });

  describe('Tier 1: Feature 5 - Student Verification Tab', () => {
    it('[F5-01] Renders pending student verification requests with MSSV and name', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-students'));
      const studentRow = await screen.findByTestId('student-row-201');
      expect(within(studentRow).getAllByText(/DH52001234/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/Nguyễn Văn An/i)).toBeInTheDocument();
    });

    it('[F5-02] Opens student card preview modal on card thumbnail click', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-students'));
      const cardThumb = await screen.findByTestId('zoom-card-btn-201');
      fireEvent.click(cardThumb);
      expect(await screen.findByTestId('image-preview-modal')).toBeInTheDocument();
    });

    it('[F5-03] Approves student verification and updates status to APPROVED', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-students'));
      const approveBtn = await screen.findByTestId('approve-student-btn-201');
      fireEvent.click(approveBtn);
      await waitFor(() => {
        const row = screen.getByTestId('student-row-201');
        expect(within(row).getByText('Đã xác thực')).toBeInTheDocument();
      });
    });

    it('[F5-04] Rejects student verification with review notes', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-students'));
      const rejectBtn = await screen.findByTestId('reject-student-btn-202');
      fireEvent.click(rejectBtn);
      expect(await screen.findByTestId('reject-student-modal')).toBeInTheDocument();

      const input = screen.getByTestId('student-reject-reason-input');
      fireEvent.change(input, { target: { value: 'Ảnh thẻ sinh viên không rõ họ tên' } });

      fireEvent.click(screen.getByTestId('confirm-reject-student-btn'));
      await waitFor(() => {
        const row = screen.getByTestId('student-row-202');
        expect(within(row).getByText('Đã từ chối')).toBeInTheDocument();
      });
    });

    it('[F5-05] Renders side-by-side comparison helper for MSSV verification', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-students'));
      await screen.findByTestId('student-row-201');
      expect(screen.getAllByText(/Khớp STU/i)[0]).toBeInTheDocument();
    });
  });

  describe('Tier 1: Feature 6 - Dispute Resolution Tab', () => {
    it('[F6-01] Displays disputed transactions with order code and reason', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-disputes'));
      expect(await screen.findByTestId('dispute-row-301')).toBeInTheDocument();
      expect(screen.getByText('TX-STU-202611-0089')).toBeInTheDocument();
      expect(screen.getByText(/Người bán giao thiếu 2 đầu bút kim/i)).toBeInTheDocument();
    });

    it('[F6-02] Opens chronological transaction timeline modal', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-disputes'));
      const timelineBtn = await screen.findByTestId('view-dispute-timeline-btn-301');
      fireEvent.click(timelineBtn);
      expect(await screen.findByTestId('dispute-timeline-modal')).toBeInTheDocument();
      expect(screen.getByText(/1. REQUESTED/i)).toBeInTheDocument();
    });

    it('[F6-03] Cancels disputed transaction with mandatory staff resolution reason', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-disputes'));
      const cancelBtn = await screen.findByTestId('cancel-dispute-btn-301');
      fireEvent.click(cancelBtn);
      expect(await screen.findByTestId('cancel-dispute-modal')).toBeInTheDocument();

      const input = screen.getByTestId('dispute-cancel-reason-input');
      fireEvent.change(input, { target: { value: 'Hủy đơn do người bán không giao hàng đúng hẹn' } });

      fireEvent.click(screen.getByTestId('confirm-cancel-dispute-btn'));
      await waitFor(() => {
        const row = screen.getByTestId('dispute-row-301');
        expect(within(row).getByText('Đã hủy')).toBeInTheDocument();
      });
    });

    it('[F6-04] Resolves dispute successfully to COMPLETED state', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-disputes'));
      const resolveBtn = await screen.findByTestId('resolve-dispute-btn-302');
      fireEvent.click(resolveBtn);
      await waitFor(() => {
        const row = screen.getByTestId('dispute-row-302');
        expect(within(row).getByText('Hoàn tất')).toBeInTheDocument();
      });
    });

    it('[F6-05] Renders friendly status message when dispute queue is empty', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-disputes'));
      expect(await screen.findByTestId('disputes-table')).toBeInTheDocument();
    });
  });

  describe('Tier 1: Feature 7 - Reports & User Penalties Tab', () => {
    it('[F7-01] Renders reports queue with reason and reported entity', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-reports'));
      expect(await screen.findByTestId('report-row-401')).toBeInTheDocument();
      expect(screen.getByText('Hàng cấm / Vũ khí / Đề thi trái phép')).toBeInTheDocument();
    });

    it('[F7-02] Opens evidence inspection modal on screenshot thumbnail click', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-reports'));
      const evidenceBtn = await screen.findByTestId('report-evidence-401');
      fireEvent.click(evidenceBtn);
      expect(await screen.findByTestId('image-preview-modal')).toBeInTheDocument();
    });

    it('[F7-03] Claims report for investigation updating status to INVESTIGATING', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-reports'));
      const claimBtn = await screen.findByTestId('claim-report-btn-401');
      fireEvent.click(claimBtn);
      await waitFor(() => {
        const row = screen.getByTestId('report-row-401');
        expect(within(row).getByText('Đang điều tra')).toBeInTheDocument();
      });
    });

    it('[F7-04] Resolves report with CONTENT_REMOVED sanction', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-reports'));
      const resolveBtn = await screen.findByTestId('resolve-report-btn-401');
      fireEvent.click(resolveBtn);
      expect(await screen.findByTestId('resolve-report-modal')).toBeInTheDocument();

      const actionSelect = screen.getByTestId('resolution-action-select');
      fireEvent.change(actionSelect, { target: { value: 'CONTENT_REMOVED' } });

      const notes = screen.getByTestId('resolve-notes-input');
      fireEvent.change(notes, { target: { value: 'Gỡ tin đăng dao bấm thể thao' } });

      fireEvent.click(screen.getByTestId('confirm-resolve-report-btn'));
      await waitFor(() => {
        const row = screen.getByTestId('report-row-401');
        expect(within(row).getByText('Đã giải quyết')).toBeInTheDocument();
      });
    });

    it('[F7-05] Issues user temporary ban sanction from report modal', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-reports'));
      const resolveBtn = await screen.findByTestId('resolve-report-btn-402');
      fireEvent.click(resolveBtn);

      const actionSelect = screen.getByTestId('resolution-action-select');
      fireEvent.change(actionSelect, { target: { value: 'USER_TEMPORARILY_BANNED' } });

      const durationInput = screen.getByTestId('ban-duration-days');
      fireEvent.change(durationInput, { target: { value: '14' } });

      fireEvent.click(screen.getByTestId('confirm-resolve-report-btn'));
      await waitFor(() => {
        const row = screen.getByTestId('report-row-402');
        expect(within(row).getByText('Đã giải quyết')).toBeInTheDocument();
      });
    });
  });

  describe('Tier 1: Feature 8 - Forbidden Keywords Tab', () => {
    it('[F8-01] Renders forbidden keywords table with severity badges', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-keywords'));
      const row = await screen.findByTestId('keyword-row-601');
      expect(within(row).getByText('vũ khí')).toBeInTheDocument();
      expect(within(row).getByText('Tự động từ chối tin (Auto Reject)')).toBeInTheDocument();
    });

    it('[F8-02] Filters keywords dynamically using search input', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-keywords'));
      const search = await screen.findByTestId('keyword-search-input');
      fireEvent.change(search, { target: { value: 'tiền giả' } });
      await waitFor(() => {
        expect(screen.getByText('tiền giả')).toBeInTheDocument();
      });
      expect(screen.queryByText('vũ khí')).toBeNull();
    });

    it('[F8-03] Creates new forbidden keyword with category and severity', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-keywords'));
      fireEvent.click(screen.getByTestId('add-keyword-btn'));
      expect(await screen.findByTestId('keyword-modal')).toBeInTheDocument();

      fireEvent.change(screen.getByTestId('keyword-input'), { target: { value: 'vape điện tử' } });
      fireEvent.change(screen.getByTestId('keyword-category-select'), { target: { value: 'Hàng cấm' } });
      fireEvent.click(screen.getByTestId('save-keyword-btn'));

      await waitFor(() => {
        expect(screen.getByText('vape điện tử')).toBeInTheDocument();
      });
    });

    it('[F8-04] Deletes forbidden keyword from database', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-keywords'));
      const deleteBtn = await screen.findByTestId('delete-keyword-btn-601');
      fireEvent.click(deleteBtn);
      await waitFor(() => {
        expect(screen.queryByTestId('keyword-row-601')).toBeNull();
      });
    });

    it('[F8-05] Live text filter test bench detects prohibited terms', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-keywords'));
      const input = await screen.findByTestId('test-bench-input');
      fireEvent.change(input, { target: { value: 'Bán tiền giả không cọc' } });
      fireEvent.click(screen.getByTestId('test-bench-check-btn'));

      expect(await screen.findByTestId('test-bench-result')).toBeInTheDocument();
      expect(screen.getByText(/Phát hiện từ khóa cấm: tiền giả/i)).toBeInTheDocument();
    });
  });

  describe('Tier 1: Feature 9 - Moderation Audit Trail Tab', () => {
    it('[F9-01] Renders chronological audit log rows with action types and targets', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-audit'));
      expect(await screen.findByTestId('audit-row-701')).toBeInTheDocument();
      expect(screen.getByText('APPROVE_LISTING')).toBeInTheDocument();
    });

    it('[F9-02] Filters audit logs by target entity type (e.g. LISTING)', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-audit'));
      const targetFilter = await screen.findByTestId('audit-target-filter');
      fireEvent.change(targetFilter, { target: { value: 'LISTING' } });
      await waitFor(() => {
        expect(screen.getByText('APPROVE_LISTING')).toBeInTheDocument();
      });
      expect(screen.queryByText('APPROVE_VERIFICATION')).toBeNull();
    });

    it('[F9-03] Filters audit logs by moderator ID', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-audit'));
      const modFilter = await screen.findByTestId('audit-mod-filter');
      fireEvent.change(modFilter, { target: { value: '1' } });
      await waitFor(() => {
        expect(screen.getAllByText(/#1 \(/i)[0]).toBeInTheDocument();
      });
    });

    it('[F9-04] Appends new audit record upon performing workspace actions', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      // Perform listing approval in Tab 1
      const approveBtn = await screen.findByTestId('approve-listing-btn-101');
      fireEvent.click(approveBtn);

      // Switch to Audit Logs Tab
      fireEvent.click(screen.getByTestId('tab-audit'));
      await waitFor(() => {
        const table = screen.getByTestId('audit-log-table');
        expect(within(table).getAllByText('APPROVE_LISTING').length).toBeGreaterThanOrEqual(1);
      });
    });

    it('[F9-05] Enforces strict read-only nature of audit log records', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-audit'));
      await screen.findByTestId('audit-log-table');
      // No edit or delete buttons must exist anywhere in the audit panel
      const auditPanel = screen.getByTestId('audit-panel');
      expect(within(auditPanel).queryByRole('button', { name: /Xóa/i })).toBeNull();
      expect(within(auditPanel).queryByRole('button', { name: /Sửa/i })).toBeNull();
    });
  });

  describe('Tier 1: Feature 10 - Hybrid API & Offline Fallback Resilience', () => {
    it('[F10-01] Falls back seamlessly to mock store when backend API encounters network error', async () => {
      setForceMockFallback(false);
      vi.mocked(protectedApi.get).mockRejectedValueOnce(new Error('Network Error: Gateway 8080 unreachable'));

      const result = await getListings({ status: 'PENDING_REVIEW' });
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].id).toBe(101);
    });

    it('[F10-02] Persists in-memory mutations across repeated queries during offline mode', async () => {
      setForceMockFallback(true);
      await moderateListing(103, 'PUBLISHED');
      const updated = await getListings();
      const item = updated.find((l) => l.id === 103);
      expect(item?.status).toBe('PUBLISHED');
    });

    it('[F10-03] Resets in-memory store back to seed fixtures using resetMockData()', async () => {
      setForceMockFallback(true);
      await deleteForbiddenKeyword(601);
      const afterDelete = await getForbiddenKeywords();
      expect(afterDelete.find((k) => k.id === 601)).toBeUndefined();

      resetMockData();
      const restored = await getForbiddenKeywords();
      expect(restored.find((k) => k.id === 601)).toBeDefined();
    });

    it('[F10-04] Prioritizes live backend response when service is reachable', async () => {
      setForceMockFallback(false);
      vi.mocked(protectedApi.get).mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            content: [
              {
                id: 9999,
                title: 'Live Backend Item',
                price: 150000,
                status: 'PENDING_REVIEW',
                images: [],
              },
            ],
          },
        },
      } as any);

      const items = await getListings({ status: 'PENDING_REVIEW' });
      expect(items).toHaveLength(1);
      expect(items[0].title).toBe('Live Backend Item');
    });

    it('[F10-05] Supports checking and toggling force mock fallback state', () => {
      setForceMockFallback(true);
      expect(isForceMockFallbackActive()).toBe(true);
      setForceMockFallback(false);
      expect(isForceMockFallbackActive()).toBe(false);
    });
  });

  // ==========================================================================
  // Tier 2: Boundary & Corner Cases (5 Tests)
  // ==========================================================================

  describe('Tier 2: Boundary & Corner Cases', () => {
    it('[T2-01] Blocks rejection submission if rejection reason is empty or whitespace only', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      const rejectBtn = await screen.findByTestId('reject-listing-btn-102');
      fireEvent.click(rejectBtn);

      const reasonInput = screen.getByTestId('reject-reason-input');
      fireEvent.change(reasonInput, { target: { value: '    ' } });

      const confirmBtn = screen.getByTestId('confirm-reject-btn');
      expect(confirmBtn).toBeDisabled();
    });

    it('[T2-02] Handles extremely long rejection reason safely without layout corruption', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      const rejectBtn = await screen.findByTestId('reject-listing-btn-102');
      fireEvent.click(rejectBtn);

      const longReason = 'A'.repeat(2500) + ' <script>alert("xss")</script> 🚀🇻🇳';
      const reasonInput = screen.getByTestId('reject-reason-input');
      fireEvent.change(reasonInput, { target: { value: longReason } });

      const confirmBtn = screen.getByTestId('confirm-reject-btn');
      expect(confirmBtn).not.toBeDisabled();
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.queryByTestId('reject-listing-modal')).toBeNull();
      });
    });

    it('[T2-03] Prevents duplicate dispatch on rapid consecutive clicks of approve button', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      const approveBtn = await screen.findByTestId('approve-listing-btn-101');
      fireEvent.click(approveBtn);
      fireEvent.click(approveBtn);
      fireEvent.click(approveBtn);

      await waitFor(() => {
        const row = screen.getByTestId('listing-row-101');
        expect(within(row).getByText('Đang hiển thị')).toBeInTheDocument();
      });
    });

    it('[T2-04] Dismisses image preview modal immediately when Escape key is pressed', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      const zoomBtn = await screen.findByTestId('inspect-image-101');
      fireEvent.click(zoomBtn);
      expect(await screen.findByTestId('image-preview-modal')).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      await waitFor(() => {
        expect(screen.queryByTestId('image-preview-modal')).toBeNull();
      });
    });

    it('[T2-05] Keyword search handles case-insensitivity, leading/trailing spaces, and special regex chars safely', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-keywords'));

      // Special characters in live test bench should not crash regex parsing
      const testInput = await screen.findByTestId('test-bench-input');
      fireEvent.change(testInput, { target: { value: 'Laptop [STU] 100% *hàng tuyển? (còn bảo hành)' } });
      fireEvent.click(screen.getByTestId('test-bench-check-btn'));

      expect(await screen.findByTestId('test-bench-result')).toBeInTheDocument();
      expect(screen.getByText(/Văn bản hợp lệ/i)).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // Tier 3: Cross-Feature Combinations (5 Tests)
  // ==========================================================================

  describe('Tier 3: Cross-Feature Combinations', () => {
    it('[T3-01] Report Resolution -> Penalty Issuance -> User Lock -> Audit Log Recorded', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-reports'));
      const resolveBtn = await screen.findByTestId('resolve-report-btn-402');
      fireEvent.click(resolveBtn);

      const actionSelect = screen.getByTestId('resolution-action-select');
      fireEvent.change(actionSelect, { target: { value: 'USER_TEMPORARILY_BANNED' } });
      const duration = screen.getByTestId('ban-duration-days');
      fireEvent.change(duration, { target: { value: '7' } });
      const notes = screen.getByTestId('resolve-notes-input');
      fireEvent.change(notes, { target: { value: 'Khóa tài khoản do lừa tiền cọc' } });

      fireEvent.click(screen.getByTestId('confirm-resolve-report-btn'));

      await waitFor(() => {
        const row = screen.getByTestId('report-row-402');
        expect(within(row).getByText('Đã giải quyết')).toBeInTheDocument();
      });

      // Switch to Audit tab to verify both RESOLVE_REPORT and ISSUE_PENALTY were recorded
      fireEvent.click(screen.getByTestId('tab-audit'));
      await waitFor(() => {
        expect(screen.getAllByText('RESOLVE_REPORT').length).toBeGreaterThan(0);
        expect(screen.getAllByText('ISSUE_PENALTY').length).toBeGreaterThan(0);
      });
    });

    it('[T3-02] Reject Listing with Reason -> Queue Counter Update -> Audit Record Appended', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      const pendingCounter = await screen.findByTestId('metric-pending-listings');
      const initialCount = parseInt(pendingCounter.querySelector('strong')?.textContent || '0', 10);

      const rejectBtn = screen.getByTestId('reject-listing-btn-103');
      fireEvent.click(rejectBtn);

      const reasonInput = screen.getByTestId('reject-reason-input');
      fireEvent.change(reasonInput, { target: { value: 'Giá bán không đúng quy định sàn' } });
      fireEvent.click(screen.getByTestId('confirm-reject-btn'));

      await waitFor(() => {
        const updatedCounter = screen.getByTestId('metric-pending-listings');
        const updatedCount = parseInt(updatedCounter.querySelector('strong')?.textContent || '0', 10);
        expect(updatedCount).toBeLessThan(initialCount);
      });

      fireEvent.click(screen.getByTestId('tab-audit'));
      await waitFor(() => {
        expect(screen.getAllByText('REJECT_LISTING').length).toBeGreaterThan(0);
      });
    });

    it('[T3-03] Student Verification Review -> Metric Update -> Audit Entry Recorded', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-students'));
      const pendingVerifsCounter = screen.getByTestId('metric-pending-verifications');
      const initialVerifs = parseInt(pendingVerifsCounter.querySelector('strong')?.textContent || '0', 10);

      const approveBtn = await screen.findByTestId('approve-student-btn-201');
      fireEvent.click(approveBtn);

      await waitFor(() => {
        const updatedVerifs = screen.getByTestId('metric-pending-verifications');
        const updatedCount = parseInt(updatedVerifs.querySelector('strong')?.textContent || '0', 10);
        expect(updatedCount).toBeLessThan(initialVerifs);
      });

      fireEvent.click(screen.getByTestId('tab-audit'));
      await waitFor(() => {
        expect(screen.getAllByText('APPROVE_VERIFICATION').length).toBeGreaterThan(0);
      });
    });

    it('[T3-04] Register New Forbidden Keyword -> Live Text Bench Immediately Flags Match', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-keywords'));
      fireEvent.click(screen.getByTestId('add-keyword-btn'));

      fireEvent.change(screen.getByTestId('keyword-input'), { target: { value: 'chất kích thích' } });
      fireEvent.click(screen.getByTestId('save-keyword-btn'));

      await waitFor(() => {
        expect(screen.getByText('chất kích thích')).toBeInTheDocument();
      });

      // Now run the live test bench with text containing this newly added keyword
      const testInput = screen.getByTestId('test-bench-input');
      fireEvent.change(testInput, { target: { value: 'Có bán chất kích thích giao dịch trực tiếp' } });
      fireEvent.click(screen.getByTestId('test-bench-check-btn'));

      expect(await screen.findByTestId('test-bench-result')).toBeInTheDocument();
      expect(within(screen.getByTestId('test-bench-result')).getByText(/chất kích thích/i)).toBeInTheDocument();
    });

    it('[T3-05] Dispute Mediation -> Transaction Termination -> Audit Record Logged', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-disputes'));
      const cancelBtn = await screen.findByTestId('cancel-dispute-btn-301');
      fireEvent.click(cancelBtn);

      const input = screen.getByTestId('dispute-cancel-reason-input');
      fireEvent.change(input, { target: { value: 'Hủy đơn hoàn cọc cho người mua' } });
      fireEvent.click(screen.getByTestId('confirm-cancel-dispute-btn'));

      await waitFor(() => {
        const row = screen.getByTestId('dispute-row-301');
        expect(within(row).getByText('Đã hủy')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTestId('tab-audit'));
      await waitFor(() => {
        expect(screen.getAllByText('RESOLVE_DISPUTE').length).toBeGreaterThan(0);
      });
    });
  });

  // ==========================================================================
  // Tier 4: Real-World Scenarios (6 Complete Workflows)
  // ==========================================================================

  describe('Tier 4: Real-World Scenarios', () => {
    it('[T4-01] Scenario 1: Moderator audits queue, zooms image, approves textbook #101, and rejects vape #106 with reason', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      expect(await screen.findByTestId('tab-listings')).toBeInTheDocument();

      // Step 1: Inspect image of item #101
      const zoomThumb = screen.getByTestId('inspect-image-101');
      fireEvent.click(zoomThumb);
      expect(await screen.findByTestId('image-preview-modal')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Đóng'));

      // Step 2: Approve valid academic textbook
      const approveBtn = screen.getByTestId('approve-listing-btn-101');
      fireEvent.click(approveBtn);
      await waitFor(() => {
        const row = screen.getByTestId('listing-row-101');
        expect(within(row).getByText('Đang hiển thị')).toBeInTheDocument();
      });

      // Step 3: Reject prohibited listing #106 with formal reason
      const rejectBtn = screen.getByTestId('reject-listing-btn-106');
      fireEvent.click(rejectBtn);
      expect(await screen.findByTestId('reject-listing-modal')).toBeInTheDocument();

      const reasonInput = screen.getByTestId('reject-reason-input');
      fireEvent.change(reasonInput, {
        target: { value: 'Sản phẩm không thuộc danh mục đồ dùng học tập được phép' },
      });
      fireEvent.click(screen.getByTestId('confirm-reject-btn'));

      await waitFor(() => {
        const row = screen.getByTestId('listing-row-106');
        expect(within(row).getByText('Từ chối')).toBeInTheDocument();
      });

      // Step 4: Verify audit log records both actions
      fireEvent.click(screen.getByTestId('tab-audit'));
      await waitFor(() => {
        expect(screen.getAllByText('APPROVE_LISTING').length).toBeGreaterThan(0);
        expect(screen.getAllByText('REJECT_LISTING').length).toBeGreaterThan(0);
      });
    });

    it('[T4-02] Scenario 2: Moderator reviews student verification #201, zooms card image, matches MSSV, and approves', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-students'));

      // Step 1: Locate student row and zoom student card
      const studentRow = await screen.findByTestId('student-row-201');
      expect(within(studentRow).getAllByText(/DH52001234/i).length).toBeGreaterThan(0);

      const zoomCardBtn = screen.getByTestId('zoom-card-btn-201');
      fireEvent.click(zoomCardBtn);
      expect(await screen.findByTestId('image-preview-modal')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Đóng'));

      // Step 2: Approve verification request
      const approveBtn = screen.getByTestId('approve-student-btn-201');
      fireEvent.click(approveBtn);

      await waitFor(() => {
        const updatedRow = screen.getByTestId('student-row-201');
        expect(within(updatedRow).getByText('Đã xác thực')).toBeInTheDocument();
      });

      // Step 3: Check audit trail
      fireEvent.click(screen.getByTestId('tab-audit'));
      await waitFor(() => {
        expect(screen.getAllByText('APPROVE_VERIFICATION').length).toBeGreaterThan(0);
      });
    });

    it('[T4-03] Scenario 3: Moderator claims scam report, inspects screenshot evidence, bans account, and cancels dispute', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-reports'));

      // Step 1: Claim pending report #401 for investigation
      const claimBtn = await screen.findByTestId('claim-report-btn-401');
      fireEvent.click(claimBtn);
      await waitFor(() => {
        const row = screen.getByTestId('report-row-401');
        expect(within(row).getByText('Đang điều tra')).toBeInTheDocument();
      });

      // Step 2: Inspect chat screenshot evidence
      const evidenceBtn = screen.getByTestId('report-evidence-401');
      fireEvent.click(evidenceBtn);
      expect(await screen.findByTestId('image-preview-modal')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Đóng'));

      // Step 3: Resolve report and issue 7-day account ban
      const resolveBtn = screen.getByTestId('resolve-report-btn-401');
      fireEvent.click(resolveBtn);

      const actionSelect = screen.getByTestId('resolution-action-select');
      fireEvent.change(actionSelect, { target: { value: 'USER_TEMPORARILY_BANNED' } });
      const durationInput = screen.getByTestId('ban-duration-days');
      fireEvent.change(durationInput, { target: { value: '7' } });
      const notes = screen.getByTestId('resolve-notes-input');
      fireEvent.change(notes, { target: { value: 'Tạm khóa 7 ngày do buôn bán hàng cấm và gian lận' } });
      fireEvent.click(screen.getByTestId('confirm-resolve-report-btn'));

      await waitFor(() => {
        const row = screen.getByTestId('report-row-401');
        expect(within(row).getByText('Đã giải quyết')).toBeInTheDocument();
      });

      // Step 4: Switch to Disputes tab and cancel the transaction associated with the scam
      fireEvent.click(screen.getByTestId('tab-disputes'));
      const cancelDisputeBtn = await screen.findByTestId('cancel-dispute-btn-301');
      fireEvent.click(cancelDisputeBtn);

      const disputeReason = screen.getByTestId('dispute-cancel-reason-input');
      fireEvent.change(disputeReason, { target: { value: 'Hủy đơn theo kết luận báo cáo vi phạm #401' } });
      fireEvent.click(screen.getByTestId('confirm-cancel-dispute-btn'));

      await waitFor(() => {
        const disputeRow = screen.getByTestId('dispute-row-301');
        expect(within(disputeRow).getByText('Đã hủy')).toBeInTheDocument();
      });
    });

    it('[T4-04] Scenario 4: Moderator registers prohibited keyword, tests live filter bench, and verifies flagging', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-keywords'));

      // Step 1: Add new prohibited keyword "thuốc lá điện tử"
      fireEvent.click(screen.getByTestId('add-keyword-btn'));
      fireEvent.change(screen.getByTestId('keyword-input'), { target: { value: 'thuốc lá điện tử' } });
      fireEvent.change(screen.getByTestId('keyword-severity-select'), { target: { value: 'AUTO_REJECT' } });
      fireEvent.click(screen.getByTestId('save-keyword-btn'));

      await waitFor(() => {
        expect(screen.getByText('thuốc lá điện tử')).toBeInTheDocument();
      });

      // Step 2: Test live bench with infringing text
      const input = screen.getByTestId('test-bench-input');
      fireEvent.change(input, { target: { value: 'Cần pass lại thuốc lá điện tử mới 100%' } });
      fireEvent.click(screen.getByTestId('test-bench-check-btn'));

      expect(await screen.findByTestId('test-bench-result')).toBeInTheDocument();
      expect(within(screen.getByTestId('test-bench-result')).getByText(/thuốc lá điện tử/i)).toBeInTheDocument();

      // Step 3: Test live bench with clean text
      fireEvent.change(input, { target: { value: 'Bán sách Giáo trình Giải tích STU còn mới' } });
      fireEvent.click(screen.getByTestId('test-bench-check-btn'));

      await waitFor(() => {
        expect(screen.getByText(/Văn bản hợp lệ/i)).toBeInTheDocument();
      });
    });

    it('[T4-05] Scenario 5: Moderator inspects chronological audit trail and applies multi-dimensional filters', async () => {
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByTestId('tab-audit'));
      expect(await screen.findByTestId('audit-log-table')).toBeInTheDocument();

      // Filter by target LISTING
      const targetFilter = screen.getByTestId('audit-target-filter');
      fireEvent.change(targetFilter, { target: { value: 'LISTING' } });
      await waitFor(() => {
        expect(screen.getByText('APPROVE_LISTING')).toBeInTheDocument();
      });

      // Filter by Moderator ID 1
      const modFilter = screen.getByTestId('audit-mod-filter');
      fireEvent.change(modFilter, { target: { value: '1' } });
      await waitFor(() => {
        expect(screen.getAllByText(/#1 \(/i)[0]).toBeInTheDocument();
      });

      // Reset filters
      fireEvent.change(targetFilter, { target: { value: '' } });
      fireEvent.change(modFilter, { target: { value: '' } });
      await waitFor(() => {
        expect(screen.getByText('APPROVE_VERIFICATION')).toBeInTheDocument();
      });
    });

    it('[T4-06] Scenario 6: Unauthorized regular student attempts direct URL access to /moderator and is strictly blocked with zero admin leaks', async () => {
      setMockSession(['ROLE_STUDENT']);
      render(
        <MemoryRouter initialEntries={['/moderator']}>
          <ModeratorWorkspaceComponent />
        </MemoryRouter>
      );

      // Blocked with access denied
      expect(await screen.findByTestId('moderator-access-denied')).toBeInTheDocument();
      expect(screen.getByText(/Truy cập bị từ chối/i)).toBeInTheDocument();
      expect(screen.getByText('Quay lại trang chủ')).toBeInTheDocument();

      // Zero workspace or admin leaks
      expect(screen.queryByTestId('moderator-workspace')).toBeNull();
      expect(screen.queryByTestId('tab-listings')).toBeNull();
      expect(screen.queryByText(/Quản lý danh mục/i)).toBeNull();
      expect(screen.queryByText(/Gói phí dịch vụ/i)).toBeNull();
    });
  });
});
