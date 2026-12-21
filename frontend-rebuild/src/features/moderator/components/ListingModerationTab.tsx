import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle, Eye, Filter, Newspaper, RefreshCw, Search, X } from 'lucide-react';
import { moderatorApi } from '../moderatorApi';
import {
  ITEM_CONDITION_LABELS,
  LISTING_STATUS_LABELS,
  type ListingFilter,
  type ListingModerationItem,
  type ListingStatus,
} from '../types';
import type { PriceCheck } from '@/features/listings/Pages';

const millions = (n: number) => n >= 1e6 ? `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu` : `${Math.round(n / 1e3)} nghìn`;
const PRICE_CHECK_CONCURRENCY = 4;

export interface ListingModerationTabProps {
  onPreviewImage?: (imageUrl: string, title?: string) => void;
  onRefreshMetrics?: () => void;
}

export function ListingModerationTab({ onPreviewImage, onRefreshMetrics }: ListingModerationTabProps) {
  const { t } = useTranslation();
  const [listings, setListings] = useState<ListingModerationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ListingStatus | 'ALL' | 'ABNORMAL_PRICE'>('PENDING_REVIEW');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [rejectingListing, setRejectingListing] = useState<ListingModerationItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Kết quả price-check theo listing.id; null = lỗi/không có dữ liệu. Giữ qua các lần đổi bộ lọc để không gọi lại.
  const [priceChecks, setPriceChecks] = useState<Record<number, PriceCheck | null>>({});
  const isHighPrice = (id: number) => !!priceChecks[id]?.available && priceChecks[id]?.verdict === 'HIGH';

  const fetchListings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await moderatorApi.getListings({
        status: statusFilter === 'ALL' || statusFilter === 'ABNORMAL_PRICE' ? undefined : statusFilter,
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

  const visibleIds = listings.map((l) => l.id).join(',');
  useEffect(() => {
    const queue = visibleIds.split(',').filter(Boolean).map(Number).filter((id) => !(id in priceChecks));
    if (!queue.length) return;
    let cancelled = false;
    const worker = async () => {
      for (let id = queue.shift(); id !== undefined && !cancelled; id = queue.shift()) {
        let result: PriceCheck | null = null;
        try { result = await moderatorApi.getPriceCheck(id); } catch { result = null; }
        if (!cancelled) setPriceChecks((prev) => ({ ...prev, [id]: result }));
      }
    };
    void Promise.all(Array.from({ length: PRICE_CHECK_CONCURRENCY }, worker));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy lại khi danh sách tin hiển thị đổi
  }, [visibleIds]);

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
    setRejectReason(
      isHighPrice(listing.id) ? t('moderator.highPriceReason') : ''
    );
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
    if (statusFilter === 'ABNORMAL_PRICE') {
      if (!isHighPrice(l.id)) return false; // chỉ lọc trên tin đã có kết quả price-check
    } else if (statusFilter !== 'ALL' && l.status !== statusFilter) {
      return false;
    }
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
          <h2>{t('moderator.listingsPanelTitle')}</h2>
          <p>
            {t('moderator.listingsPanelDesc')}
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
          <span>{loading ? t('moderator.loading') : t('moderator.refresh')}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <select
          data-testid="listing-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ListingStatus | 'ALL' | 'ABNORMAL_PRICE')}
          aria-label="Lọc theo trạng thái tin"
        >
          <option value="PENDING_REVIEW">{t('moderator.filterPending')}</option>
          <option value="ABNORMAL_PRICE">{t('moderator.filterAbnormal')}</option>
          <option value="PUBLISHED">{t('moderator.filterPublished')}</option>
          <option value="REJECTED">{t('moderator.filterRejected')}</option>
          <option value="ALL">{t('moderator.filterAll')}</option>
        </select>

        <input
          data-testid="listing-search-input"
          type="text"
          placeholder={t('moderator.searchListingsPlaceholder')}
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
            Không có tin đăng nào phù hợp với bộ lọc trạng thái "{statusFilter === 'ABNORMAL_PRICE' ? t('moderator.filterAbnormal') : LISTING_STATUS_LABELS[statusFilter as ListingStatus] || 'Tất cả'}"
            {searchKeyword ? ` và từ khóa "${searchKeyword}"` : ''}.
          </p>
        </div>
      ) : (
        <div className="data-table-container">
          <table data-testid="listing-table" className="data-table">
            <thead>
              <tr>
                <th>{t('moderator.colImage')}</th>
                <th>{t('moderator.colTitleCategory')}</th>
                <th>{t('moderator.colSeller')}</th>
                <th>{t('moderator.colPrice')}</th>
                <th>{t('moderator.colStatus')}</th>
                <th>{t('moderator.colActions')}</th>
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
                        <strong>{item.sellerName || t('moderator.stuStudent')}</strong>
                        <div style={{ fontSize: '12px', color: 'var(--adm-text-muted)' }}>
                          MSSV: {item.sellerStudentCode || t('moderator.studentIdNotUpdated')}
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                        <strong style={{ color: isHighPrice(item.id) ? '#be123c' : 'var(--adm-text-primary)' }}>
                          {item.price.toLocaleString('vi-VN')} ₫
                        </strong>
                        {isHighPrice(item.id) && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: '11px',
                              fontWeight: 700,
                              color: '#be123c',
                              background: '#fff1f2',
                              border: '1px solid #fecdd3',
                              borderRadius: 999,
                              padding: '2px 8px',
                            }}
                          >
                            <AlertCircle size={12} aria-hidden="true" />
                            {t('moderator.highPriceBadge')}
                          </span>
                        )}
                        {item.id in priceChecks && (
                          <small style={{ fontSize: '11px', color: 'var(--adm-text-muted)' }}>
                            {priceChecks[item.id]?.available
                              ? t('moderator.fairRange', { low: millions(priceChecks[item.id]!.fairLow), high: millions(priceChecks[item.id]!.fairHigh), newPrice: millions(priceChecks[item.id]!.newPrice) })
                              : t('moderator.noPriceData')}
                          </small>
                        )}
                      </div>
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
                        {item.status === 'PENDING_REVIEW'
                          ? t('moderator.statusPending')
                          : item.status === 'PUBLISHED'
                          ? t('moderator.statusPublished')
                          : item.status === 'REJECTED'
                          ? t('moderator.statusRejected')
                          : LISTING_STATUS_LABELS[item.status] || item.status}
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
                              <span>{t('moderator.approve')}</span>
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
                              <span>{t('moderator.reject')}</span>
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
                          <span>{t('moderator.viewImage')}</span>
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
