import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, Eye, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { moderatorApi } from '../moderatorApi';
import {
  PENALTY_TYPE_LABELS,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  REPORT_TARGET_TYPE_LABELS,
  RESOLUTION_ACTION_LABELS,
  type PenaltyType,
  type ReportFilter,
  type ReportItem,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
  type ResolutionAction,
} from '../types';

export interface ReportManagementTabProps {
  onPreviewImage?: (imageUrl: string, title?: string) => void;
  onRefreshMetrics?: () => void;
}

export function ReportManagementTab({ onPreviewImage, onRefreshMetrics }: ReportManagementTabProps) {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'ALL'>('ALL');
  const [targetTypeFilter, setTargetTypeFilter] = useState<ReportTargetType | 'ALL'>('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');

  // Resolve Modal State
  const [resolvingReport, setResolvingReport] = useState<ReportItem | null>(null);
  const [reportResolutionAction, setReportResolutionAction] = useState<ResolutionAction>('CONTENT_REMOVED');
  const [reportBanDuration, setReportBanDuration] = useState('7');
  const [reportNotes, setReportNotes] = useState('');

  // Dismiss Modal State
  const [dismissingReport, setDismissingReport] = useState<ReportItem | null>(null);
  const [dismissNotes, setDismissNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const data = await moderatorApi.getReports({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        targetType: targetTypeFilter === 'ALL' ? undefined : targetTypeFilter,
      });
      setReports(data);
    } catch (err) {
      console.warn('[ReportManagementTab] Failed to fetch reports:', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, targetTypeFilter]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // Modal Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (resolvingReport) setResolvingReport(null);
        if (dismissingReport) setDismissingReport(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [resolvingReport, dismissingReport]);

  const handleClaim = async (id: number) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await moderatorApi.claimReport(id);
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: 'INVESTIGATING' } : r))
      );
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[ReportManagementTab] Claim failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenResolve = (report: ReportItem) => {
    setResolvingReport(report);
    setReportResolutionAction('CONTENT_REMOVED');
    setReportBanDuration('7');
    setReportNotes('');
  };

  const handleConfirmResolve = async () => {
    if (!resolvingReport) return;
    setIsSubmitting(true);
    try {
      await moderatorApi.resolveReport(resolvingReport.id, reportResolutionAction, reportNotes);

      const targetUserId = resolvingReport.reportedUserId || resolvingReport.targetId || 42;
      if (
        reportResolutionAction === 'USER_TEMPORARILY_BANNED' ||
        reportResolutionAction === 'USER_PERMANENTLY_BANNED'
      ) {
        const pType: PenaltyType =
          reportResolutionAction === 'USER_PERMANENTLY_BANNED' ? 'PERMANENT_BAN' : 'TEMPORARY_BAN';
        const duration = parseInt(reportBanDuration, 10) || 7;
        await moderatorApi.issuePenalty(
          targetUserId,
          resolvingReport.id,
          pType,
          reportNotes || 'Xử phạt theo báo cáo vi phạm',
          duration
        );
        await moderatorApi.toggleUserLock(targetUserId, false);
      }

      setReports((prev) =>
        prev.map((r) =>
          r.id === resolvingReport.id
            ? {
                ...r,
                status: 'RESOLVED',
                resolutionAction: reportResolutionAction,
                resolutionNotes: reportNotes,
                resolvedAt: new Date().toISOString(),
              }
            : r
        )
      );
      setResolvingReport(null);
      setReportNotes('');
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[ReportManagementTab] Resolve failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDismiss = (report: ReportItem) => {
    setDismissingReport(report);
    setDismissNotes('');
  };

  const handleConfirmDismiss = async () => {
    if (!dismissingReport) return;
    setIsSubmitting(true);
    try {
      await moderatorApi.dismissReport(dismissingReport.id, dismissNotes);
      setReports((prev) =>
        prev.map((r) =>
          r.id === dismissingReport.id
            ? {
                ...r,
                status: 'DISMISSED',
                resolutionNotes: dismissNotes,
                resolvedAt: new Date().toISOString(),
              }
            : r
        )
      );
      setDismissingReport(null);
      setDismissNotes('');
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[ReportManagementTab] Dismiss failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter reports client-side by search
  const filteredReports = reports.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (targetTypeFilter !== 'ALL' && r.targetType !== targetTypeFilter) return false;
    if (searchKeyword.trim()) {
      const q = searchKeyword.trim().toLowerCase();
      return (
        String(r.id).includes(q) ||
        (r.targetTitle && r.targetTitle.toLowerCase().includes(q)) ||
        (r.details && r.details.toLowerCase().includes(q)) ||
        (r.reporterName && r.reporterName.toLowerCase().includes(q)) ||
        (r.reportedUserName && r.reportedUserName.toLowerCase().includes(q)) ||
        r.reason.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <section data-testid="reports-panel" className="tab-panel">
      {/* Panel Header */}
      <div className="panel-header">
        <div className="panel-title-area">
          <h2>Quản lý đánh giá & Xử lý báo cáo vi phạm</h2>
          <p>
            Tiếp nhận tố cáo từ sinh viên (lừa đảo, hàng cấm, gian lận cọc), xem chứng cứ hình ảnh và áp dụng chế tài xử phạt người dùng.
          </p>
        </div>
        <button
          type="button"
          className="btn-sm"
          onClick={fetchReports}
          disabled={loading}
          title="Tải lại danh sách báo cáo"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{loading ? 'Đang tải...' : 'Làm mới'}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <select
          data-testid="report-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ReportStatus | 'ALL')}
          aria-label="Lọc theo trạng thái báo cáo"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ xử lý (PENDING)</option>
          <option value="INVESTIGATING">Đang điều tra (INVESTIGATING)</option>
          <option value="RESOLVED">Đã giải quyết (RESOLVED)</option>
          <option value="DISMISSED">Đã bác bỏ (DISMISSED)</option>
        </select>

        <select
          data-testid="report-type-filter"
          value={targetTypeFilter}
          onChange={(e) => setTargetTypeFilter(e.target.value as ReportTargetType | 'ALL')}
          aria-label="Lọc theo loại đối tượng bị tố cáo"
        >
          <option value="ALL">Tất cả đối tượng</option>
          <option value="LISTING">Tin đăng (LISTING)</option>
          <option value="USER">Tài khoản người dùng (USER)</option>
          <option value="COMMENT">Bình luận (COMMENT)</option>
          <option value="MESSAGE">Tin nhắn hội thoại (MESSAGE)</option>
        </select>

        <input
          data-testid="report-search-input"
          type="text"
          placeholder="Tìm kiếm theo mã báo cáo, chi tiết, người tố cáo..."
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
          aria-label="Tìm kiếm báo cáo"
        />
      </div>

      {/* Reports Table */}
      {filteredReports.length === 0 ? (
        <div data-testid="empty-reports" role="status" className="empty-state">
          <ShieldAlert size={36} aria-hidden="true" />
          <h3>Không tìm thấy báo cáo vi phạm nào</h3>
          <p>Hiện không có báo cáo nào phù hợp với bộ lọc đã chọn.</p>
        </div>
      ) : (
        <div className="data-table-container">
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
              {filteredReports.map((item) => (
                <tr key={item.id} data-testid={`report-row-${item.id}`}>
                  <td>
                    <div>
                      <span className="badge" style={{ fontSize: '11px' }}>
                        {REPORT_TARGET_TYPE_LABELS[item.targetType] || item.targetType}
                      </span>
                      <div style={{ fontSize: '12px', color: 'var(--adm-text-secondary)', marginTop: 2 }}>
                        ID: #{item.targetId}
                      </div>
                      {item.targetTitle && (
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--adm-text-primary)' }}>
                          {item.targetTitle}
                        </div>
                      )}
                    </div>
                  </td>

                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <strong style={{ color: 'var(--adm-danger)' }}>
                        {REPORT_REASON_LABELS[item.reason] || item.reason}
                      </strong>
                      <div className="text-muted" style={{ fontSize: '12.5px' }}>
                        {item.details || 'Không có mô tả chi tiết'}
                      </div>
                      {item.resolutionAction && (
                        <div style={{ fontSize: '11px', color: 'var(--adm-success)', marginTop: 2 }}>
                          Biện pháp: {RESOLUTION_ACTION_LABELS[item.resolutionAction] || item.resolutionAction}
                        </div>
                      )}
                    </div>
                  </td>

                  <td>
                    {item.evidenceImageUrl ? (
                      <button
                        type="button"
                        data-testid={`report-evidence-${item.id}`}
                        className="table-thumbnail-btn"
                        onClick={() =>
                          onPreviewImage?.(item.evidenceImageUrl!, `Chứng cứ báo cáo #${item.id}`)
                        }
                        title="Bấm để phóng to xem ảnh chứng cứ"
                        aria-label={`Xem bằng chứng báo cáo #${item.id}`}
                      >
                        <img
                          src={item.evidenceImageUrl}
                          alt="Bằng chứng"
                          width={48}
                          height={48}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/placeholder.png';
                          }}
                        />
                      </button>
                    ) : (
                      <span style={{ fontSize: '12px', color: 'var(--adm-text-muted)' }}>
                        Không có ảnh
                      </span>
                    )}
                  </td>

                  <td>
                    <div style={{ fontSize: '12.5px' }}>
                      <div>
                        Người báo: #{item.reporterId} {item.reporterName ? `(${item.reporterName})` : ''}
                      </div>
                      <div style={{ color: item.reportedUserId ? 'var(--adm-danger)' : 'inherit' }}>
                        Bị tố cáo: #{item.reportedUserId || '-'} {item.reportedUserName ? `(${item.reportedUserName})` : ''}
                      </div>
                    </div>
                  </td>

                  <td>
                    <span
                      className={`badge status-${item.status.toLowerCase()} status-pill ${
                        item.status === 'RESOLVED'
                          ? 'success'
                          : item.status === 'DISMISSED'
                          ? 'info'
                          : item.status === 'INVESTIGATING'
                          ? 'warning'
                          : 'danger'
                      }`}
                    >
                      {REPORT_STATUS_LABELS[item.status] || item.status}
                    </span>
                    {item.assignedModeratorName && (
                      <div style={{ fontSize: '11px', color: 'var(--adm-text-muted)', marginTop: 2 }}>
                        {item.assignedModeratorName}
                      </div>
                    )}
                  </td>

                  <td>
                    <div className="action-btn-group">
                      {item.status === 'PENDING' && (
                        <button
                          type="button"
                          data-testid={`claim-report-btn-${item.id}`}
                          className="button primary btn-sm"
                          disabled={isSubmitting}
                          onClick={() => handleClaim(item.id)}
                          title="Tiếp nhận thụ lý điều tra báo cáo này"
                        >
                          <span>Tiếp nhận</span>
                        </button>
                      )}

                      {(item.status === 'PENDING' || item.status === 'INVESTIGATING') && (
                        <>
                          <button
                            type="button"
                            data-testid={`resolve-report-btn-${item.id}`}
                            className="button success btn-sm success"
                            disabled={isSubmitting}
                            onClick={() => handleOpenResolve(item)}
                            title="Giải quyết báo cáo và áp dụng chế tài"
                          >
                            <CheckCircle size={13} aria-hidden="true" />
                            <span>Xử lý vi phạm</span>
                          </button>

                          <button
                            type="button"
                            data-testid={`dismiss-report-btn-${item.id}`}
                            className="button btn-sm"
                            disabled={isSubmitting}
                            onClick={() => handleOpenDismiss(item)}
                            title="Bác bỏ báo cáo không có cơ sở"
                          >
                            <X size={13} aria-hidden="true" />
                            <span>Bác bỏ</span>
                          </button>
                        </>
                      )}

                      {item.evidenceImageUrl && (
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() =>
                            onPreviewImage?.(item.evidenceImageUrl!, `Chứng cứ báo cáo #${item.id}`)
                          }
                          title="Soi ảnh bằng chứng"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Xem chứng cứ</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Resolve Report Modal */}
      {resolvingReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Xử lý báo cáo vi phạm #${resolvingReport.id}`}
          data-testid="resolve-report-modal"
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResolvingReport(null);
          }}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h3>Xử lý báo cáo vi phạm #{resolvingReport.id}</h3>
              <button
                type="button"
                className="close-btn"
                onClick={() => setResolvingReport(null)}
                aria-label="Đóng cửa sổ"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--adm-text-secondary)', marginBottom: 16 }}>
              Chọn biện pháp chế tài theo Quy chế kiểm duyệt STU đối với hành vi <strong>{REPORT_REASON_LABELS[resolvingReport.reason]}</strong>.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 4 }}>
                  Biện pháp xử lý:
                </label>
                <select
                  data-testid="resolution-action-select"
                  value={reportResolutionAction}
                  onChange={(e) => setReportResolutionAction(e.target.value as ResolutionAction)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--adm-border)',
                    borderRadius: 'var(--adm-radius-md)',
                    fontSize: '13.5px',
                    backgroundColor: 'var(--adm-surface)',
                  }}
                >
                  <option value="CONTENT_REMOVED">Gỡ bỏ nội dung vi phạm</option>
                  <option value="WARNING_SENT">Gửi cảnh cáo nhắc nhở</option>
                  <option value="USER_TEMPORARILY_BANNED">Tạm khóa tài khoản (7 ngày)</option>
                  <option value="USER_PERMANENTLY_BANNED">Khóa tài khoản vĩnh viễn</option>
                  <option value="NO_ACTION">Không xử lý thêm</option>
                </select>
              </div>

              {reportResolutionAction === 'USER_TEMPORARILY_BANNED' && (
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 4 }}>
                    Thời gian khóa (ngày):
                  </label>
                  <input
                    data-testid="ban-duration-days"
                    type="number"
                    min="1"
                    max="90"
                    value={reportBanDuration}
                    onChange={(e) => setReportBanDuration(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: '1px solid var(--adm-border)',
                      borderRadius: 'var(--adm-radius-md)',
                      fontSize: '13.5px',
                    }}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 4 }}>
                  Ghi chú quyết định:
                </label>
                <textarea
                  data-testid="resolve-notes-input"
                  rows={3}
                  placeholder="Ghi chú kết luận xử lý..."
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid var(--adm-border)',
                    borderRadius: 'var(--adm-radius-md)',
                    fontSize: '13.5px',
                    resize: 'vertical',
                  }}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="button btn-sm"
                onClick={() => setResolvingReport(null)}
                disabled={isSubmitting}
              >
                Hủy
              </button>

              <button
                type="button"
                data-testid="confirm-resolve-report-btn"
                className="button success btn-sm success"
                disabled={isSubmitting}
                onClick={handleConfirmResolve}
              >
                {isSubmitting ? 'Đang xử lý...' : 'Xác nhận xử lý'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dismiss Report Modal */}
      {dismissingReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Bác bỏ báo cáo vi phạm #${dismissingReport.id}`}
          data-testid="dismiss-report-modal"
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDismissingReport(null);
          }}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h3>Bác bỏ báo cáo #{dismissingReport.id}</h3>
              <button
                type="button"
                className="close-btn"
                onClick={() => setDismissingReport(null)}
                aria-label="Đóng cửa sổ"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--adm-text-secondary)', marginBottom: 16 }}>
              Nhập lý do bác bỏ (ví dụ: Bằng chứng không đủ xác thực, hiểu lầm trong trao đổi, không vi phạm quy chế sàn).
            </p>

            <textarea
              data-testid="dismiss-notes-input"
              rows={3}
              placeholder="Nhập lý do bác bỏ báo cáo..."
              value={dismissNotes}
              onChange={(e) => setDismissNotes(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid var(--adm-border)',
                borderRadius: 'var(--adm-radius-md)',
                fontSize: '13.5px',
                resize: 'vertical',
              }}
            />

            <div className="modal-actions">
              <button
                type="button"
                className="button btn-sm"
                onClick={() => setDismissingReport(null)}
                disabled={isSubmitting}
              >
                Hủy
              </button>

              <button
                type="button"
                data-testid="confirm-dismiss-report-btn"
                className="button primary btn-sm"
                disabled={isSubmitting}
                onClick={handleConfirmDismiss}
              >
                {isSubmitting ? 'Đang xử lý...' : 'Xác nhận bác bỏ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default ReportManagementTab;
