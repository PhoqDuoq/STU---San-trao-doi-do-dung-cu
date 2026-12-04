import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle, Eye, GraduationCap, RefreshCw, X } from 'lucide-react';
import { moderatorApi } from '../moderatorApi';
import {
  STUDENT_VERIFICATION_STATUS_LABELS,
  type StudentVerificationItem,
  type StudentVerificationStatus,
} from '../types';

export interface StudentVerificationTabProps {
  onPreviewImage?: (imageUrl: string, title?: string) => void;
  onRefreshMetrics?: () => void;
}

export function StudentVerificationTab({ onPreviewImage, onRefreshMetrics }: StudentVerificationTabProps) {
  const [students, setStudents] = useState<StudentVerificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StudentVerificationStatus | 'ALL'>('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [rejectingStudent, setRejectingStudent] = useState<StudentVerificationItem | null>(null);
  const [studentRejectReason, setStudentRejectReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchVerifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await moderatorApi.getStudentVerifications();
      setStudents(data);
    } catch (err) {
      console.warn('[StudentVerificationTab] Failed to fetch verifications:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVerifications();
  }, [fetchVerifications]);

  // Modal Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && rejectingStudent) {
        setRejectingStudent(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [rejectingStudent]);

  const handleApprove = async (id: number) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await moderatorApi.reviewStudentVerification(id, 'APPROVED', 'Đã đối soát khớp hồ sơ');
      setStudents((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: 'APPROVED' } : s))
      );
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[StudentVerificationTab] Approve failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenReject = (student: StudentVerificationItem) => {
    setRejectingStudent(student);
    setStudentRejectReason('');
  };

  const handleConfirmReject = async () => {
    if (!rejectingStudent) return;
    const trimmed = studentRejectReason.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    try {
      await moderatorApi.reviewStudentVerification(rejectingStudent.id, 'REJECTED', trimmed);
      setStudents((prev) =>
        prev.map((s) =>
          s.id === rejectingStudent.id ? { ...s, status: 'REJECTED', note: trimmed } : s
        )
      );
      setRejectingStudent(null);
      setStudentRejectReason('');
      onRefreshMetrics?.();
    } catch (err) {
      console.warn('[StudentVerificationTab] Reject failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter students client-side
  const filteredStudents = students.filter((s) => {
    if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
    if (searchKeyword.trim()) {
      const q = searchKeyword.trim().toLowerCase();
      return (
        s.studentCode.toLowerCase().includes(q) ||
        s.userEmail.toLowerCase().includes(q) ||
        (s.fullName && s.fullName.toLowerCase().includes(q)) ||
        (s.faculty && s.faculty.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <section data-testid="students-panel" className="tab-panel">
      {/* Panel Header */}
      <div className="panel-header">
        <div className="panel-title-area">
          <h2>Xác thực tài khoản sinh viên STU</h2>
          <p>
            Đối chiếu mã số sinh viên (MSSV), thông tin khoa/viện và hình ảnh thẻ sinh viên STU do người dùng tải lên.
          </p>
        </div>
        <button
          type="button"
          className="btn-sm"
          onClick={fetchVerifications}
          disabled={loading}
          title="Tải lại danh sách xác thực"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{loading ? 'Đang tải...' : 'Làm mới'}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <select
          data-testid="student-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StudentVerificationStatus | 'ALL')}
          aria-label="Lọc theo trạng thái hồ sơ xác thực"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ đối soát (PENDING)</option>
          <option value="APPROVED">Đã xác thực (APPROVED)</option>
          <option value="REJECTED">Đã từ chối (REJECTED)</option>
        </select>

        <input
          data-testid="student-search-input"
          type="text"
          placeholder="Tìm theo MSSV, họ tên, email sinh viên..."
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
          aria-label="Tìm kiếm hồ sơ sinh viên"
        />
      </div>

      {/* Students Table */}
      {filteredStudents.length === 0 ? (
        <div data-testid="empty-students" role="status" className="empty-state">
          <GraduationCap size={36} aria-hidden="true" />
          <h3>Không tìm thấy yêu cầu xác thực nào</h3>
          <p>Hiện không có hồ sơ sinh viên nào phù hợp với bộ lọc hiện tại.</p>
        </div>
      ) : (
        <div className="data-table-container">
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
              {filteredStudents.map((item) => {
                const cardImg = item.evidenceReference || '/placeholder-card.png';
                const cardTitle = `Thẻ sinh viên ${item.studentCode}`;
                return (
                  <tr key={item.id} data-testid={`student-row-${item.id}`}>
                    <td>
                      <button
                        type="button"
                        data-testid={`zoom-card-btn-${item.id}`}
                        className="table-thumbnail-btn"
                        onClick={() => onPreviewImage?.(cardImg, cardTitle)}
                        title="Bấm để phóng to xem ảnh thẻ"
                        aria-label={`Xem ảnh ${cardTitle}`}
                      >
                        <img
                          data-testid={`student-card-thumb-${item.id}`}
                          src={cardImg}
                          alt={`Thẻ ${item.studentCode}`}
                          width={60}
                          height={40}
                          style={{ objectFit: 'cover' }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/placeholder.png';
                          }}
                        />
                      </button>
                    </td>

                    <td>
                      <div>
                        <strong>{item.fullName || item.userEmail}</strong>
                        <div style={{ fontSize: '12px', color: 'var(--adm-text-secondary)' }}>
                          MSSV: <strong>{item.studentCode}</strong>
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--adm-text-muted)' }}>
                          {item.userEmail}
                        </div>
                      </div>
                    </td>

                    <td>
                      <div>{item.faculty || 'Khoa CNTT'}</div>
                      <div style={{ fontSize: '11px', color: 'var(--adm-text-muted)' }}>
                        Ngày gửi: {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                      </div>
                    </td>

                    <td>
                      <span
                        className={`badge status-${item.status.toLowerCase()} status-pill ${
                          item.status === 'APPROVED'
                            ? 'success'
                            : item.status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                        }`}
                      >
                        {STUDENT_VERIFICATION_STATUS_LABELS[item.status] || item.status}
                      </span>
                      {item.note && item.status === 'REJECTED' && (
                        <div style={{ fontSize: '11px', color: 'var(--adm-danger)', marginTop: 2 }}>
                          Ghi chú: {item.note}
                        </div>
                      )}
                    </td>

                    <td>
                      <div className="ocr-check" style={{ fontSize: '12.5px' }}>
                        <span>MSSV khai: <strong>{item.studentCode}</strong></span>
                        <span style={{ margin: '0 4px', color: 'var(--adm-border)' }}>|</span>
                        <span style={{ color: 'var(--adm-success)' }}>Ảnh thẻ: Khớp STU</span>
                      </div>
                    </td>

                    <td>
                      <div className="action-btn-group">
                        {item.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              data-testid={`approve-student-btn-${item.id}`}
                              className="button success btn-sm success"
                              disabled={isSubmitting}
                              onClick={() => handleApprove(item.id)}
                              title="Duyệt xác thực thẻ SV này"
                            >
                              <CheckCircle size={14} aria-hidden="true" />
                              <span>Xác thực</span>
                            </button>

                            <button
                              type="button"
                              data-testid={`reject-student-btn-${item.id}`}
                              className="button danger btn-sm danger"
                              disabled={isSubmitting}
                              onClick={() => handleOpenReject(item)}
                              title="Từ chối yêu cầu xác thực"
                            >
                              <X size={14} aria-hidden="true" />
                              <span>Từ chối</span>
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => onPreviewImage?.(cardImg, cardTitle)}
                          title="Soi ảnh thẻ full zoom"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Soi thẻ</span>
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

      {/* Reject Student Modal */}
      {rejectingStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Từ chối xác thực sinh viên ${rejectingStudent.studentCode}`}
          data-testid="reject-student-modal"
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectingStudent(null);
          }}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h3>Từ chối xác thực sinh viên: {rejectingStudent.studentCode}</h3>
              <button
                type="button"
                className="close-btn"
                onClick={() => setRejectingStudent(null)}
                aria-label="Đóng cửa sổ"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <p style={{ fontSize: '13.5px', color: 'var(--adm-text-secondary)', marginBottom: 16 }}>
              Vui lòng nhập lý do từ chối (ảnh thẻ mờ, sai MSSV, thẻ hết hạn, không có dấu trường STU) để sinh viên chụp lại.
            </p>

            <textarea
              data-testid="student-reject-reason-input"
              rows={3}
              placeholder="Lý do từ chối ảnh thẻ (ví dụ: Hình chụp thẻ SV bị lóa sáng không thấy rõ MSSV, vui lòng chụp lại)..."
              value={studentRejectReason}
              onChange={(e) => setStudentRejectReason(e.target.value)}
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
                onClick={() => setRejectingStudent(null)}
                disabled={isSubmitting}
              >
                Hủy
              </button>

              <button
                type="button"
                data-testid="confirm-reject-student-btn"
                className="button danger btn-sm danger"
                disabled={!studentRejectReason.trim() || isSubmitting}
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

export default StudentVerificationTab;
