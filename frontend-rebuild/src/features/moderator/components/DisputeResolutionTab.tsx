import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, Clock, Eye, RefreshCw, Scale, X } from 'lucide-react';
import { moderatorApi } from '../moderatorApi';
import {
  TRANSACTION_STATUS_LABELS,
  type DisputeTransactionItem,
  type TransactionStatus,
} from '../types';

export interface DisputeResolutionTabProps {
  onPreviewImage?: (imageUrl: string, title?: string) => void;
  onRefreshMetrics?: () => void;
}

export function DisputeResolutionTab({ onPreviewImage, onRefreshMetrics }: DisputeResolutionTabProps) {
  const [disputes, setDisputes] = useState<DisputeTransactionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTimelineDispute, setActiveTimelineDispute] = useState<DisputeTransactionItem | null>(null);
  const [cancellingDispute, setCancellingDispute] = useState<DisputeTransactionItem | null>(null);
  const [disputeCancelReason, setDisputeCancelReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await moderatorApi.getDisputes();
      setDisputes(data);
    } catch (err) {
      console.warn('[DisputeResolutionTab] Failed to fetch disputes:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDisputes();
  }, [fetchDisputes]);

  // Modal Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeTimelineDispute) setActiveTimelineDispute(null);
        if (cancellingDispute) setCancellingDispute(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeTimelineDispute, cancellingDispute]);

  const handleOpenCancel = (item: DisputeTransactionItem) => {
    setCancellingDispute(item);
    setDisputeCancelReason('');
  };

  const handleConfirmCancel = async () => {
    if (!cancellingDispute) return;
    const trimmed = disputeCancelReason.trim();
    if (!trimmed) return;

    setIsSubmitting(true);
    try {
      await moderatorApi.resolveDispute(cancellingDispute.id, 'CANCEL', trimmed);
      setDisputes((prev) =>
        prev.map((d) =>
          d.id === cancellingDispute.id
            ? { ...d, status: 'CANCELLED', cancelReason: trimmed }
            : d
        )
      );
      setCancellingDispute(null);
      setDisputeCancelReason('');
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[DisputeResolutionTab] Cancel dispute failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResolveCompleted = async (id: number, reason: string = 'Hai bên đã thống nhất xong khiếu nại') => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await moderatorApi.resolveDispute(id, 'RESOLVE', reason);
      setDisputes((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: 'COMPLETED', resolutionNotes: reason } : d))
      );
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[DisputeResolutionTab] Resolve dispute failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section data-testid="disputes-panel" className="tab-panel">
      {/* Panel Header */}
      <div className="panel-header">
        <div className="panel-title-area">
          <h2>Giám sát giao dịch & Giải quyết khiếu nại, tranh chấp</h2>
          <p>
            Xem lịch sử quy trình giao dịch, can thiệp hòa giải thỏa thuận hoặc hủy giao dịch hoàn tiền theo quy chế sàn STU.
          </p>
        </div>
        <button
          type="button"
          className="btn-sm"
          onClick={fetchDisputes}
          disabled={loading}
          title="Tải lại danh sách tranh chấp"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{loading ? 'Đang tải...' : 'Làm mới'}</span>
        </button>
      </div>

      {/* Disputes Table or Empty State */}
      {disputes.length === 0 ? (
        <div data-testid="empty-disputes" role="status" className="empty-state">
          <Scale size={36} aria-hidden="true" />
          <h3>Hiện không có giao dịch nào đang tranh chấp</h3>
          <p>Tất cả các cuộc giao dịch mua bán đồ dùng giữa sinh viên đang diễn ra thuận lợi.</p>
        </div>
      ) : (
        <div className="data-table-container">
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <strong>{item.transactionCode}</strong>
                      <button
                        type="button"
                        data-testid={`view-dispute-timeline-btn-${item.id}`}
                        className="button text-sm btn-sm"
                        style={{ width: 'fit-content', padding: '2px 8px', fontSize: '11.5px' }}
                        onClick={() => setActiveTimelineDispute(item)}
                        title="Xem dòng thời gian tiến trình giao dịch"
                      >
                        <Clock size={12} aria-hidden="true" />
                        <span>Lịch sử</span>
                      </button>
                    </div>
                  </td>

                  <td>
                    <div>
                      <strong>{item.listingTitle || 'Đồ dùng sinh viên'}</strong>
                      <div style={{ fontSize: '12px', color: 'var(--adm-text-secondary)', marginTop: 2 }}>
                        Người mua: {item.buyerName || `ID #${item.buyerId}`} ({item.buyerStudentCode || 'MSSV'})
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--adm-text-secondary)' }}>
                        Người bán: {item.sellerName || `ID #${item.sellerId}`} ({item.sellerStudentCode || 'MSSV'})
                      </div>
                      {item.meetingLocation && (
                        <div style={{ fontSize: '11px', color: 'var(--adm-text-muted)' }}>
                          Điểm hẹn: {item.meetingLocation} {item.meetingTime ? `(${item.meetingTime})` : ''}
                        </div>
                      )}
                    </div>
                  </td>

                  <td>
                    <strong style={{ color: 'var(--adm-text-primary)' }}>
                      {(item.agreedPrice ?? item.listingPrice ?? 0).toLocaleString('vi-VN')} ₫
                    </strong>
                  </td>

                  <td>
                    <div style={{ color: 'var(--adm-danger)', fontWeight: 500, fontSize: '13px' }}>
                      {item.disputeReason || 'Khiếu nại sản phẩm'}
                    </div>
                    {item.cancelReason && (
                      <div style={{ fontSize: '11px', color: 'var(--adm-text-muted)', marginTop: 2 }}>
                        Lý do hủy: {item.cancelReason}
                      </div>
                    )}
                    {item.resolutionNotes && (
                      <div style={{ fontSize: '11px', color: 'var(--adm-success)', marginTop: 2 }}>
                        Ghi chú xử lý: {item.resolutionNotes}
                      </div>
                    )}
                  </td>

                  <td>
                    <span
                      className={`badge status-${item.status.toLowerCase()} status-pill ${
                        item.status === 'COMPLETED'
                          ? 'success'
                          : item.status === 'CANCELLED'
                          ? 'danger'
                          : item.status === 'DISPUTED'
                          ? 'warning'
                          : 'info'
                      }`}
                    >
                      {TRANSACTION_STATUS_LABELS[item.status] || item.status}
                    </span>
                  </td>

                  <td>
                    <div className="action-btn-group">
                      {item.status === 'DISPUTED' && (
                        <>
                          <button
                            type="button"
                            data-testid={`cancel-dispute-btn-${item.id}`}
                            className="button danger btn-sm danger"
                            disabled={isSubmitting}
                            onClick={() => handleOpenCancel(item)}
                            title="Hủy giao dịch / Hoàn tiền"
                          >
                            <X size={14} aria-hidden="true" />
                            <span>Hủy giao dịch</span>
                          </button>

                          <button
                            type="button"
                            data-testid={`resolve-dispute-btn-${item.id}`}
                            className="button success btn-sm success"
                            disabled={isSubmitting}
                            onClick={() => handleResolveCompleted(item.id)}
                            title="Xác nhận hòa giải thành công / Hoàn tất"
                          >
                            <CheckCircle size={14} aria-hidden="true" />
                            <span>Xử lý hoàn tất</span>
                          </button>
                        </>
                      )}

                      {item.listingImageUrl && (
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => onPreviewImage?.(item.listingImageUrl!, item.listingTitle)}
                          title="Xem ảnh sản phẩm trong giao dịch"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Xem ảnh</span>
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

      {/* Cancel Dispute Modal */}
      {cancellingDispute && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Hủy giao dịch khiếu nại ${cancellingDispute.transactionCode}`}
          data-testid="cancel-dispute-modal"
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCancellingDispute(null);
          }}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h3>Hủy giao dịch khiếu nại: {cancellingDispute.transactionCode}</h3>
              <button
                type="button"
                className="close-btn"
                onClick={() => setCancellingDispute(null)}
                aria-label="Đóng cửa sổ"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--adm-text-secondary)', marginBottom: 16 }}>
              Nhập căn cứ xử lý hủy giao dịch. Hệ thống sẽ khôi phục trạng thái tin đăng hoặc xử lý hoàn tiền nếu có.
            </p>

            <textarea
              data-testid="dispute-cancel-reason-input"
              rows={3}
              placeholder="Lý do hủy giao dịch (ví dụ: Hàng không đúng mô tả, người bán không đến điểm hẹn)..."
              value={disputeCancelReason}
              onChange={(e) => setDisputeCancelReason(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                border: '1px solid var(--adm-border)',
                borderRadius: 'var(--adm-radius-md)',
                fontSize: '13.5px',
                outline: 'none',
                resize: 'vertical',
                backgroundColor: 'var(--adm-surface)',
                color: 'var(--adm-text-primary)',
              }}
            />

            <div className="modal-actions">
              <button
                type="button"
                className="button btn-sm"
                onClick={() => setCancellingDispute(null)}
                disabled={isSubmitting}
              >
                Đóng
              </button>

              <button
                type="button"
                data-testid="confirm-cancel-dispute-btn"
                className="button danger btn-sm danger"
                disabled={!disputeCancelReason.trim() || isSubmitting}
                onClick={handleConfirmCancel}
              >
                {isSubmitting ? 'Đang xử lý...' : 'Xác nhận hủy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispute Timeline Modal */}
      {activeTimelineDispute && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Lịch sử giao dịch ${activeTimelineDispute.transactionCode}`}
          data-testid="dispute-timeline-modal"
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveTimelineDispute(null);
          }}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h3>Lịch sử giao dịch: {activeTimelineDispute.transactionCode}</h3>
              <button
                type="button"
                className="close-btn"
                onClick={() => setActiveTimelineDispute(null)}
                aria-label="Đóng cửa sổ"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--adm-text-secondary)', marginBottom: 12 }}>
              Dòng sự kiện ghi nhận các mốc thay đổi trạng thái giao dịch:
            </p>

            <ul style={{ paddingLeft: '20px', lineHeight: '1.8', fontSize: '13.5px', color: 'var(--adm-text-primary)' }}>
              <li>1. REQUESTED: Sinh viên gửi yêu cầu mua hàng</li>
              <li>2. CONFIRMED: Người bán đã chốt lịch hẹn</li>
              <li>3. DISPUTED: Phát sinh khiếu nại hàng hóa</li>
              {activeTimelineDispute.timeline &&
                activeTimelineDispute.timeline.map((t, idx) => (
                  <li key={t.id || idx}>
                    {idx + 4}. {t.status}: {t.note || 'Cập nhật trạng thái'}
                  </li>
                ))}
            </ul>

            <div className="modal-actions">
              <button
                type="button"
                className="button btn-sm"
                onClick={() => setActiveTimelineDispute(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default DisputeResolutionTab;
