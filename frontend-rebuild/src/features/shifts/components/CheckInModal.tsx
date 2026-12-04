import React, { useState } from 'react';
import { LogIn, X, Clock, Calendar, User } from 'lucide-react';
import type { ShiftAssignment } from '../types';
import { formatVietnamTimeDate } from '../calendarUtils';

export interface CheckInModalProps {
  shift: ShiftAssignment;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (dutyNotes?: string) => void;
}

export const CheckInModal: React.FC<CheckInModalProps> = ({
  shift,
  isOpen,
  onClose,
  onConfirm,
}) => {
  const [dutyNotes, setDutyNotes] = useState('');
  const currentTimeStr = formatVietnamTimeDate(new Date());

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(dutyNotes.trim() ? dutyNotes.trim() : undefined);
    onClose();
  };

  return (
    <div className="shift-modal-scrim" data-testid="checkin-modal" role="dialog" aria-modal="true">
      <div className="shift-modal">
        <div className="shift-modal-header">
          <h3>
            <LogIn size={18} className="text-emerald-600" />
            <span>Xác nhận Vào ca trực</span>
          </h3>
          <button
            type="button"
            className="shift-modal-close"
            onClick={onClose}
            aria-label="Đóng"
            data-testid="modal-close-btn"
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
                <span className="modal-info-val">
                  {shift.staffName} ({shift.staffRole})
                </span>
              </div>
              <div className="modal-info-row">
                <span className="modal-info-label flex items-center gap-1.5">
                  <Clock size={13} /> Thời điểm vào ca:
                </span>
                <span className="modal-info-val text-emerald-600">{currentTimeStr}</span>
              </div>
            </div>

            <div className="shift-modal-field">
              <label htmlFor="checkin-duty-notes">Ghi chú tình hình đầu ca (tùy chọn):</label>
              <textarea
                id="checkin-duty-notes"
                data-testid="checkin-notes-input"
                placeholder="Ví dụ: Nhận bàn giao tài khoản trực, hệ thống hoạt động bình thường..."
                value={dutyNotes}
                onChange={e => setDutyNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="shift-modal-footer">
            <button
              type="button"
              className="modal-btn modal-btn-cancel"
              onClick={onClose}
              data-testid="btn-cancel-checkin"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="modal-btn modal-btn-primary bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-700"
              data-testid="btn-confirm-checkin"
            >
              <LogIn size={15} />
              <span>Xác nhận vào ca</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
