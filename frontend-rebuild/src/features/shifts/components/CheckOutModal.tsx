import React, { useState } from 'react';
import { LogOut, X, Clock, Calendar, User, FileText } from 'lucide-react';
import type { ShiftAssignment } from '../types';
import { formatVietnamTimeDate } from '../calendarUtils';

export interface CheckOutModalProps {
  shift: ShiftAssignment;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (handoverNotes?: string) => void;
}

export const CheckOutModal: React.FC<CheckOutModalProps> = ({
  shift,
  isOpen,
  onClose,
  onConfirm,
}) => {
  const [handoverNotes, setHandoverNotes] = useState('');

  if (!isOpen) return null;

  const checkInDate = shift.checkInTime ? new Date(shift.checkInTime) : null;
  const hasValidCheckIn = Boolean(checkInDate && !Number.isNaN(checkInDate.getTime()));
  const checkInFormatted =
    hasValidCheckIn && shift.checkInTime
      ? formatVietnamTimeDate(shift.checkInTime, { includeYear: false })
      : 'Chưa ghi nhận';

  const now = new Date();
  const elapsedMinutes =
    hasValidCheckIn && checkInDate
      ? Math.max(1, Math.round((now.getTime() - checkInDate.getTime()) / 60000))
      : 1;

  const hours = Math.floor(elapsedMinutes / 60);
  const mins = elapsedMinutes % 60;
  const elapsedFormatted = hours > 0 ? `${hours} giờ ${mins} phút` : `${mins} phút`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(handoverNotes.trim() ? handoverNotes.trim() : undefined);
    onClose();
  };

  return (
    <div className="shift-modal-scrim" data-testid="checkout-modal" role="dialog" aria-modal="true">
      <div className="shift-modal">
        <div className="shift-modal-header">
          <h3>
            <LogOut size={18} className="text-amber-600" />
            <span>Xác nhận Hoàn thành & Bàn giao Ca trực</span>
          </h3>
          <button
            type="button"
            className="shift-modal-close"
            onClick={onClose}
            aria-label="Đóng"
            data-testid="modal-close-checkout-btn"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="shift-modal-body">
            <div className="modal-info-panel">
              <div className="modal-info-row">
                <span className="modal-info-label flex items-center gap-1.5">
                  <Calendar size={13} /> Ca trực:
                </span>
                <span className="modal-info-val">
                  {shift.slotName} ({shift.startTime} - {shift.endTime})
                </span>
              </div>
              <div className="modal-info-row">
                <span className="modal-info-label flex items-center gap-1.5">
                  <User size={13} /> Nhân sự trực:
                </span>
                <span className="modal-info-val">{shift.staffName}</span>
              </div>
              <div className="modal-info-row">
                <span className="modal-info-label flex items-center gap-1.5">
                  <Clock size={13} /> Đã vào ca lúc:
                </span>
                <span className="modal-info-val text-slate-700">{checkInFormatted}</span>
              </div>
              <div className="modal-info-row">
                <span className="modal-info-label flex items-center gap-1.5">
                  <Clock size={13} /> Tổng thời gian trực:
                </span>
                <span className="modal-info-val text-amber-600 font-bold">{elapsedFormatted}</span>
              </div>
            </div>

            {shift.dutyNotes && (
              <div className="shift-notes-box">
                <strong>Ghi chú đầu ca:</strong> {shift.dutyNotes}
              </div>
            )}

            <div className="shift-modal-field">
              <label htmlFor="checkout-handover-notes">
                Ghi chú bàn giao & Báo cáo ca trực (tùy chọn):
              </label>
              <textarea
                id="checkout-handover-notes"
                data-testid="checkout-notes-input"
                placeholder="Ví dụ: Đã duyệt 15 tin mới, xác minh 3 sinh viên, 0 vụ việc vi phạm tồn đọng..."
                value={handoverNotes}
                onChange={e => setHandoverNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="shift-modal-footer">
            <button
              type="button"
              className="modal-btn modal-btn-cancel"
              onClick={onClose}
              data-testid="btn-cancel-checkout"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="modal-btn modal-btn-primary bg-amber-500 text-slate-900 hover:bg-amber-600 border-amber-600"
              data-testid="btn-confirm-checkout"
            >
              <LogOut size={15} />
              <span>Xác nhận hoàn thành ca</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
