import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Calendar,
  GraduationCap,
  History,
  Newspaper,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useSession } from '@/features/session/Session';
import { moderatorApi } from './moderatorApi';
import type { ModeratorMetrics } from './types';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { ListingModerationTab } from './components/ListingModerationTab';
import { StudentVerificationTab } from './components/StudentVerificationTab';
import { DisputeResolutionTab } from './components/DisputeResolutionTab';
import { ReportManagementTab } from './components/ReportManagementTab';
import { ForbiddenKeywordsTab } from './components/ForbiddenKeywordsTab';
import { AuditLogsTab } from './components/AuditLogsTab';
import { ShiftRosterView, DutyStatusBadge } from '../shifts';
import './moderator.css';

export type ModeratorTabKey = 'listings' | 'students' | 'disputes' | 'reports' | 'keywords' | 'audit' | 'roster';

export function ModeratorWorkspace() {
  const session = useSession();
  const location = useLocation();

  // Determine initial tab from query param ?tab= or default to 'listings'
  const [activeTab, setActiveTab] = useState<ModeratorTabKey>('listings');

  // Metrics
  const [metrics, setMetrics] = useState<ModeratorMetrics>({
    pendingListings: 0,
    pendingVerifications: 0,
    activeDisputes: 0,
    pendingReports: 0,
    totalKeywords: 0,
    actionsToday: 0,
  });
  const [metricsLoading, setMetricsLoading] = useState(false);

  // Shared Image Preview Modal
  const [imageModal, setImageModal] = useState<{
    isOpen: boolean;
    imageUrl: string;
    title: string;
  }>({
    isOpen: false,
    imageUrl: '',
    title: '',
  });

  const fetchMetrics = useCallback(async () => {
    setMetricsLoading(true);
    try {
      const data = await moderatorApi.getMetrics();
      setMetrics(data);
    } catch (err) {
      console.warn('[ModeratorWorkspace] Failed to fetch metrics:', err);
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session.status === 'authenticated') {
      fetchMetrics();
    }
  }, [session.status, fetchMetrics]);

  // Sync tab from URL search param if present on mount
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tabParam = params.get('tab') as ModeratorTabKey | null;
    if (tabParam && ['listings', 'students', 'disputes', 'reports', 'keywords', 'audit', 'roster'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [location.search]);

  // Handle image preview trigger
  const handlePreviewImage = (imageUrl: string, title?: string) => {
    setImageModal({
      isOpen: true,
      imageUrl,
      title: title || 'Xem ảnh chi tiết',
    });
  };

  // User roles & authorisations
  const roles = useMemo(() => session.user?.roles || [], [session.user?.roles]);
  const isAuthorized = useMemo(() => {
    return roles.some((r) => ['ROLE_MODERATOR', 'MODERATOR', 'ROLE_ADMIN', 'ADMIN'].includes(r));
  }, [roles]);
  const isAdmin = useMemo(() => {
    return roles.some((r) => ['ROLE_ADMIN', 'ADMIN'].includes(r));
  }, [roles]);

  // 1. Loading State
  if (session.status === 'loading') {
    return (
      <div className="moderator-page" role="status" aria-busy="true">
        <header className="moderator-topbar">
          <div className="moderator-brand">
            <span className="brand-mark">S</span>
            <div>
              <strong>STU Marketplace</strong>
              <small>Bàn làm việc Kiểm duyệt viên</small>
            </div>
          </div>
        </header>
        <div className="moderator-container moderator-loading-skeleton">
          <div className="skeleton-box" style={{ height: 48, width: 320, marginBottom: 24 }} />
          <div className="skeleton-box" style={{ height: 110, width: '100%', marginBottom: 24 }} />
          <div className="skeleton-box" style={{ height: 52, width: '100%', marginBottom: 24 }} />
          <div className="skeleton-box" style={{ height: 400, width: '100%' }} />
        </div>
      </div>
    );
  }

  // 2. Unauthenticated Guest State
  if (session.status === 'guest' || !session.user) {
    return (
      <div className="moderator-page">
        <header className="moderator-topbar">
          <Link to="/" className="moderator-brand">
            <span className="brand-mark">S</span>
            <div>
              <strong>STU Marketplace</strong>
              <small>Bàn làm việc Kiểm duyệt viên</small>
            </div>
          </Link>
        </header>
        <div
          data-testid="moderator-login-prompt"
          role="alert"
          className="container moderator-auth-barrier"
        >
          <div className="moderator-auth-icon prompt">
            <ShieldAlert size={28} />
          </div>
          <h2>Yêu cầu đăng nhập</h2>
          <p>
            Vui lòng đăng nhập bằng tài khoản có thẩm quyền (Kiểm duyệt viên / Admin) để truy cập không
            gian làm việc này.
          </p>
          <Link to="/login?redirect=%2Fmoderator" className="button primary">
            Đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  // 3. Unauthorized User State (RBAC barrier)
  if (!isAuthorized) {
    return (
      <div className="moderator-page">
        <header className="moderator-topbar">
          <Link to="/" className="moderator-brand">
            <span className="brand-mark">S</span>
            <div>
              <strong>STU Marketplace</strong>
              <small>Bàn làm việc Kiểm duyệt viên</small>
            </div>
          </Link>
        </header>
        <div
          data-testid="moderator-access-denied"
          role="alert"
          className="container moderator-auth-barrier"
        >
          <div className="moderator-auth-icon denied">
            <AlertTriangle size={28} />
          </div>
          <h2>Truy cập bị từ chối</h2>
          <p>
            Quyền truy cập bị từ chối: Bàn làm việc chỉ dành cho Kiểm duyệt viên STU. Bạn không có quyền
            truy cập không gian kiểm duyệt viên.
          </p>
          <Link to="/" className="button">
            Quay lại trang chủ
          </Link>
        </div>
      </div>
    );
  }

  // User initials for avatar
  const userInitials = (() => {
    const name = session.user.fullName?.trim();
    if (!name) return 'KD';
    const parts = name.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  })();

  return (
    <div data-testid="moderator-workspace" className="moderator-page moderator-workspace">
      {/* Topbar Navigation */}
      <header className="moderator-topbar">
        <div className="moderator-brand-wrap">
          <Link to="/moderator" className="moderator-brand" aria-label="Bàn làm việc Kiểm duyệt viên STU">
            <span className="brand-mark">S</span>
            <div>
              <strong>STU Marketplace</strong>
              <small>Không gian Kiểm duyệt</small>
            </div>
          </Link>
          <span className="moderator-role-badge">
            <ShieldCheck size={12} aria-hidden="true" />
            {isAdmin ? 'Quản trị viên (Admin)' : 'Kiểm duyệt viên (Moderator)'}
          </span>
        </div>

        <div className="moderator-topbar-tools">
          <DutyStatusBadge
            staffId={session.user.id}
            onClick={() => setActiveTab('roster')}
          />

          <div className="moderator-user-pill">
            <span className="moderator-avatar">{userInitials}</span>
            <span>{session.user.fullName}</span>
          </div>

          <Link to="/" className="moderator-nav-link" title="Quay về trang mua bán">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Về sàn STU</span>
          </Link>

          {isAdmin && (
            <Link to="/admin" className="moderator-nav-link" title="Đến Bảng điều khiển Quản trị viên">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Trang Admin</span>
            </Link>
          )}
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="moderator-container">
        {/* Workspace Header */}
        <header className="workspace-header">
          <div>
            <h1>Không gian làm việc Kiểm duyệt viên STU</h1>
            <p className="user-greeting">
              Xin chào <strong>{session.user.fullName}</strong> ({roles.join(', ')})
            </p>
          </div>
          <div className="header-action-group">
            <button
              type="button"
              className="btn-sm"
              onClick={fetchMetrics}
              disabled={metricsLoading}
              title="Cập nhật lại số liệu thống kê"
            >
              <RefreshCw size={14} className={metricsLoading ? 'animate-spin' : ''} aria-hidden="true" />
              <span>{metricsLoading ? 'Đang tải...' : 'Làm mới'}</span>
            </button>
          </div>
        </header>

        {/* Metrics Overview Row */}
        <section className="metrics-bar" aria-label="Thống kê kiểm duyệt">
          <div
            data-testid="metric-pending-listings"
            className="metric-card tone-accent"
            onClick={() => setActiveTab('listings')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setActiveTab('listings')}
          >
            <div className="metric-card-header">
              <span>Tin chờ duyệt</span>
              <div className="metric-card-icon">
                <Newspaper size={18} />
              </div>
            </div>
            <strong>{metrics.pendingListings}</strong>
          </div>

          <div
            data-testid="metric-pending-verifications"
            className="metric-card tone-accent"
            onClick={() => setActiveTab('students')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setActiveTab('students')}
          >
            <div className="metric-card-header">
              <span>SV chờ xác thực</span>
              <div className="metric-card-icon">
                <GraduationCap size={18} />
              </div>
            </div>
            <strong>{metrics.pendingVerifications}</strong>
          </div>

          <div
            data-testid="metric-active-disputes"
            className="metric-card tone-warning"
            onClick={() => setActiveTab('disputes')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setActiveTab('disputes')}
          >
            <div className="metric-card-header">
              <span>Tranh chấp đang xử lý</span>
              <div className="metric-card-icon">
                <Scale size={18} />
              </div>
            </div>
            <strong>{metrics.activeDisputes}</strong>
          </div>

          <div
            data-testid="metric-pending-reports"
            className="metric-card tone-danger"
            onClick={() => setActiveTab('reports')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setActiveTab('reports')}
          >
            <div className="metric-card-header">
              <span>Báo cáo chờ xử lý</span>
              <div className="metric-card-icon">
                <AlertTriangle size={18} />
              </div>
            </div>
            <strong>{metrics.pendingReports}</strong>
          </div>

          <div
            data-testid="metric-total-keywords"
            className="metric-card tone-accent"
            onClick={() => setActiveTab('keywords')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setActiveTab('keywords')}
          >
            <div className="metric-card-header">
              <span>Từ khóa cấm</span>
              <div className="metric-card-icon">
                <Ban size={18} />
              </div>
            </div>
            <strong>{metrics.totalKeywords}</strong>
          </div>

          <div
            data-testid="metric-actions-today"
            className="metric-card tone-success"
            onClick={() => setActiveTab('audit')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setActiveTab('audit')}
          >
            <div className="metric-card-header">
              <span>Tác vụ hôm nay</span>
              <div className="metric-card-icon">
                <History size={18} />
              </div>
            </div>
            <strong>{metrics.actionsToday}</strong>
          </div>
        </section>

        {/* Tab Navigation (6 Domains) */}
        <nav className="tab-navigation" role="tablist" aria-label="Phân hệ kiểm duyệt">
          <button
            role="tab"
            aria-selected={activeTab === 'listings'}
            data-testid="tab-listings"
            className={activeTab === 'listings' ? 'active' : ''}
            onClick={() => setActiveTab('listings')}
          >
            <Newspaper size={16} aria-hidden="true" />
            <span>Kiểm duyệt tin đăng</span>
            {metrics.pendingListings > 0 && (
              <span className="tab-badge has-pending">{metrics.pendingListings}</span>
            )}
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'students'}
            data-testid="tab-students"
            className={activeTab === 'students' ? 'active' : ''}
            onClick={() => setActiveTab('students')}
          >
            <GraduationCap size={16} aria-hidden="true" />
            <span>Xác thực sinh viên</span>
            {metrics.pendingVerifications > 0 && (
              <span className="tab-badge has-pending">{metrics.pendingVerifications}</span>
            )}
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'disputes'}
            data-testid="tab-disputes"
            className={activeTab === 'disputes' ? 'active' : ''}
            onClick={() => setActiveTab('disputes')}
          >
            <Scale size={16} aria-hidden="true" />
            <span>Xử lý tranh chấp</span>
            {metrics.activeDisputes > 0 && (
              <span className="tab-badge has-pending">{metrics.activeDisputes}</span>
            )}
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'reports'}
            data-testid="tab-reports"
            className={activeTab === 'reports' ? 'active' : ''}
            onClick={() => setActiveTab('reports')}
          >
            <AlertTriangle size={16} aria-hidden="true" />
            <span>Báo cáo vi phạm</span>
            {metrics.pendingReports > 0 && (
              <span className="tab-badge has-pending">{metrics.pendingReports}</span>
            )}
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'keywords'}
            data-testid="tab-keywords"
            className={activeTab === 'keywords' ? 'active' : ''}
            onClick={() => setActiveTab('keywords')}
          >
            <Ban size={16} aria-hidden="true" />
            <span>Từ khóa cấm</span>
            {metrics.totalKeywords > 0 && (
              <span className="tab-badge">{metrics.totalKeywords}</span>
            )}
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'audit'}
            data-testid="tab-audit"
            className={activeTab === 'audit' ? 'active' : ''}
            onClick={() => setActiveTab('audit')}
          >
            <History size={16} aria-hidden="true" />
            <span>Nhật ký kiểm toán</span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'roster'}
            data-testid="tab-roster"
            className={activeTab === 'roster' ? 'active' : ''}
            onClick={() => setActiveTab('roster')}
          >
            <Calendar size={16} aria-hidden="true" />
            <span>Lịch trực & Điểm danh</span>
          </button>
        </nav>

        {/* Tab Panels */}
        <main>
          {activeTab === 'listings' && (
            <ListingModerationTab
              onPreviewImage={handlePreviewImage}
              onRefreshMetrics={fetchMetrics}
            />
          )}

          {activeTab === 'students' && (
            <StudentVerificationTab
              onPreviewImage={handlePreviewImage}
              onRefreshMetrics={fetchMetrics}
            />
          )}

          {activeTab === 'disputes' && (
            <DisputeResolutionTab
              onPreviewImage={handlePreviewImage}
              onRefreshMetrics={fetchMetrics}
            />
          )}

          {activeTab === 'reports' && (
            <ReportManagementTab
              onPreviewImage={handlePreviewImage}
              onRefreshMetrics={fetchMetrics}
            />
          )}

          {activeTab === 'keywords' && (
            <ForbiddenKeywordsTab onRefreshMetrics={fetchMetrics} />
          )}

          {activeTab === 'audit' && (
            <AuditLogsTab onRefreshMetrics={fetchMetrics} />
          )}

          {activeTab === 'roster' && (
            <ShiftRosterView
              currentUserRole="MODERATOR"
              currentUserId={session.user?.id}
              currentUserName={session.user?.fullName}
            />
          )}
        </main>
      </div>

      {/* Shared Image Preview Modal */}
      <ImagePreviewModal
        isOpen={imageModal.isOpen}
        imageUrl={imageModal.imageUrl}
        title={imageModal.title}
        onClose={() => setImageModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}

export default ModeratorWorkspace;
