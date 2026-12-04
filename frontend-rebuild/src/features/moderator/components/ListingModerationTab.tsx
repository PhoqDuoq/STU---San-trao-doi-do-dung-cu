import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle, Eye, Filter, Newspaper, RefreshCw, Search, X } from 'lucide-react';
import { moderatorApi } from '../moderatorApi';
import {
  ITEM_CONDITION_LABELS,
  LISTING_STATUS_LABELS,
  type ListingFilter,
  type ListingModerationItem,
  type ListingStatus,
} from '../types';

export interface ListingModerationTabProps {
  onPreviewImage?: (imageUrl: string, title?: string) => void;
  onRefreshMetrics?: () => void;
}

export function ListingModerationTab({ onPreviewImage, onRefreshMetrics }: ListingModerationTabProps) {
  const [listings, setListings] = useState<ListingModerationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ListingStatus | 'ALL'>('PENDING_REVIEW');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [rejectingListing, setRejectingListing] = useState<ListingModerationItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await moderatorApi.getListings({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      });
      setListings(data);
    } catch (err) {
      console.warn('[ListingModerationTab] Failed to fetch listings:', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  // Modal Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && rejectingListing) {
        setRejectingListing(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [rejectingListing]);

  const handleApprove = async (id: number) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await moderatorApi.moderateListing(id, 'PUBLISHED', 'Đã duyệt tin công khai');
      setListings((prev) =>
        prev.map((l) => (l.id === id ? { ...l, status: 'PUBLISHED' } : l))
      );
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[ListingModerationTab] Approve failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenReject = (listing: ListingModerationItem) => {
    setRejectingListing(listing);
    setRejectReason('');
    setRejectError('');
  };

  const handleConfirmReject = async () => {
    if (!rejectingListing) return;
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      setRejectError('Vui lòng nhập lý do từ chối tin đăng');
      return;
    }
    setIsSubmitting(true);
    try {
      await moderatorApi.moderateListing(rejectingListing.id, 'REJECTED', trimmed);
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
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[ListingModerationTab] Reject failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter listings by search keyword client-side
  const filteredListings = listings.filter((l) => {
    if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
    if (searchKeyword.trim()) {
      const q = searchKeyword.trim().toLowerCase();
      return (
        l.title.toLowerCase().includes(q) ||
        (l.sellerStudentCode && l.sellerStudentCode.toLowerCase().includes(q)) ||
        (l.sellerName && l.sellerName.toLowerCase().includes(q)) ||
        (l.categoryName && l.categoryName.toLowerCase().includes(q)) ||
        String(l.id).includes(q)
      );
    }
    return true;
  });

  return (
    <section data-testid="listings-panel" className="tab-panel">
      {/* Panel Header */}
      <div className="panel-header">
        <div className="panel-title-area">
          <h2>Quản lý & Kiểm duyệt tin đăng</h2>
          <p>
            Kiểm tra thông tin chi tiết, hình ảnh sản phẩm, duyệt công khai (PUBLISHED) hoặc từ chối (REJECTED) kèm lý do.
          </p>
        </div>
        <button
          type="button"
          className="btn-sm"
          onClick={fetchListings}
          disabled={loading}
          title="Tải lại danh sách tin đăng"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{loading ? 'Đang tải...' : 'Làm mới'}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <select
          data-testid="listing-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ListingStatus | 'ALL')}
          aria-label="Lọc theo trạng thái tin"
        >
          <option value="PENDING_REVIEW">Chờ duyệt (PENDING_REVIEW)</option>
          <option value="PUBLISHED">Đang hiển thị (PUBLISHED)</option>
          <option value="REJECTED">Đã từ chối (REJECTED)</option>
          <option value="ALL">Tất cả trạng thái</option>
        </select>

        <input
          data-testid="listing-search-input"
          type="text"
          placeholder="Tìm kiếm tin đăng theo tiêu đề, MSSV, tên người bán..."
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
          aria-label="Tìm kiếm tin đăng"
        />
      </div>

      {/* Listings Table or Empty State */}
      {filteredListings.length === 0 ? (
        <div data-testid="empty-listings" role="status" className="empty-state">
          <Newspaper size={36} aria-hidden="true" />
          <h3>Không tìm thấy tin đăng nào</h3>
          <p>
            Không có tin đăng nào phù hợp với bộ lọc trạng thái "{LISTING_STATUS_LABELS[statusFilter as ListingStatus] || 'Tất cả'}"
            {searchKeyword ? ` và từ khóa "${searchKeyword}"` : ''}.
          </p>
        </div>
      ) : (
        <div className="data-table-container">
          <table data-testid="listing-table" className="data-table">
            <thead>
              <tr>
                <th>Ảnh</th>
                <th>Tiêu đề & Danh mục</th>
                <th>Người bán</th>
                <th>Giá bán</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredListings.map((item) => {
                const primaryImage = item.images && item.images.length > 0 ? item.images[0].storageKey : '/placeholder.png';
                return (
                  <tr key={item.id} data-testid={`listing-row-${item.id}`}>
                    <td>
                      <button
                        type="button"
                        data-testid={`inspect-image-${item.id}`}
                        className="table-thumbnail-btn"
                        onClick={() => onPreviewImage?.(primaryImage, item.title)}
                        title="Bấm để phóng to xem ảnh"
                        aria-label={`Xem ảnh sản phẩm ${item.title}`}
                      >
                        <img
                          src={primaryImage}
                          alt={item.title}
                          width={48}
                          height={48}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/placeholder.png';
                          }}
                        />
                      </button>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <strong>{item.title}</strong>
                        <div style={{ fontSize: '12px', color: 'var(--adm-text-muted)' }}>
                          {item.categoryName || 'Chung'} • Tình trạng: {ITEM_CONDITION_LABELS[item.itemCondition] || item.itemCondition}
                          {item.conditionPercent ? ` (${item.conditionPercent}%)` : ''}
                        </div>
                        {item.rejectReason && item.status === 'REJECTED' && (
                          <div style={{ fontSize: '12px', color: 'var(--adm-danger)', marginTop: 2 }}>
                            Lý do từ chối: {item.rejectReason}
                          </div>
                        )}
                      </div>
                    </td>

                    <td>
                      <div>
                        <strong>{item.sellerName || 'Sinh viên STU'}</strong>
                        <div style={{ fontSize: '12px', color: 'var(--adm-text-muted)' }}>
                          MSSV: {item.sellerStudentCode || 'Chưa cập nhật'}
                        </div>
                      </div>
                    </td>

                    <td>
                      <strong style={{ color: 'var(--adm-text-primary)' }}>
                        {item.price.toLocaleString('vi-VN')} ₫
                      </strong>
                    </td>

                    <td>
                      <span
                        className={`badge status-${item.status.toLowerCase()} status-pill ${
                          item.status === 'PUBLISHED'
                            ? 'success'
                            : item.status === 'REJECTED'
                            ? 'danger'
                            : item.status === 'PENDING_REVIEW'
                            ? 'warning'
                            : 'info'
                        }`}
                      >
                        {LISTING_STATUS_LABELS[item.status] || item.status}
                      </span>
                    </td>

                    <td>
                      <div className="action-btn-group">
                        {item.status === 'PENDING_REVIEW' && (
                          <>
                            <button
                              type="button"
                              data-testid={`approve-listing-btn-${item.id}`}
                              className="button success btn-sm success"
                              disabled={isSubmitting}
                              onClick={() => handleApprove(item.id)}
                              title="Duyệt đăng tin công khai"
                            >
                              <CheckCircle size={14} aria-hidden="true" />
                              <span>Duyệt tin</span>
                            </button>

                            <button
                              type="button"
                              data-testid={`reject-listing-btn-${item.id}`}
                              className="button danger btn-sm danger"
                              disabled={isSubmitting}
                              onClick={() => handleOpenReject(item)}
                              title="Từ chối tin đăng vi phạm"
                            >
                              <X size={14} aria-hidden="true" />
                              <span>Từ chối</span>
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => onPreviewImage?.(primaryImage, item.title)}
                          title="Xem chi tiết ảnh"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Xem ảnh</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Reject Listing Modal */}
      {rejectingListing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Từ chối tin đăng ${rejectingListing.title}`}
          data-testid="reject-listing-modal"
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectingListing(null);
          }}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h3>Từ chối tin đăng: {rejectingListing.title}</h3>
              <button
                type="button"
                className="close-btn"
                onClick={() => setRejectingListing(null)}
                aria-label="Đóng cửa sổ"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--adm-text-secondary)', marginBottom: 16 }}>
              Vui lòng nhập lý do từ chối cụ thể để người bán chỉnh sửa hợp lệ. Lý do này sẽ được gửi đến sinh viên qua thông báo hệ thống.
            </p>

            <textarea
              data-testid="reject-reason-input"
              rows={4}
              placeholder="Nhập lý do từ chối (ví dụ: Hình ảnh mờ, chứa hàng cấm, sai thông tin MSSV, giá bán không hợp lệ)..."
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                setRejectError('');
              }}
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

            {rejectError && (
              <p style={{ color: 'var(--adm-danger)', fontSize: '13px', marginTop: 8 }}>
                {rejectError}
              </p>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="button btn-sm"
                onClick={() => setRejectingListing(null)}
                disabled={isSubmitting}
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                data-testid="confirm-reject-btn"
                className="button danger btn-sm danger"
                disabled={!rejectReason.trim() || isSubmitting}
                onClick={handleConfirmReject}
              >
                {isSubmitting ? 'Đang xử lý...' : 'Xác nhận từ chối'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default ListingModerationTab;
