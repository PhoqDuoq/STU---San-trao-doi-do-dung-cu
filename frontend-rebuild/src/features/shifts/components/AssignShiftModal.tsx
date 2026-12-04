import React, { useState, useEffect } from 'react';
import { UserCheck, X, Calendar, Clock, User, Shield } from 'lucide-react';
import type { ShiftAssignment, ShiftSlotKey, StaffRole } from '../types';
import { SHIFT_SLOTS, STAFF_PRESETS } from '../shiftService';

export interface AssignShiftModalProps {
  initialShift?: ShiftAssignment | null;
  selectedDate: string;
  isOpen: boolean;
  onClose: () => void;
  onAssign: (data: Omit<ShiftAssignment, 'id' | 'status' | 'checkInTime' | 'checkOutTime' | 'dutyNotes' | 'handoverNotes'>) => void;
}

export const AssignShiftModal: React.FC<AssignShiftModalProps> = ({
  initialShift,
  selectedDate,
  isOpen,
  onClose,
  onAssign,
}) => {
  const [date, setDate] = useState(selectedDate);
  const [slotKey, setSlotKey] = useState<ShiftSlotKey>(initialShift?.slotKey || 'MORNING');
  const [selectedPresetId, setSelectedPresetId] = useState<number>(initialShift?.staffId || STAFF_PRESETS[0].staffId);
  const [staffName, setStaffName] = useState(initialShift?.staffName || STAFF_PRESETS[0].staffName);
  const [staffEmail, setStaffEmail] = useState(initialShift?.staffEmail || STAFF_PRESETS[0].staffEmail);
  const [staffRole, setStaffRole] = useState<StaffRole>(initialShift?.staffRole || STAFF_PRESETS[0].staffRole);

  useEffect(() => {
    if (initialShift) {
      setDate(initialShift.date);
      setSlotKey(initialShift.slotKey);
      setSelectedPresetId(initialShift.staffId);
      setStaffName(initialShift.staffName);
      setStaffEmail(initialShift.staffEmail);
      setStaffRole(initialShift.staffRole);
    } else {
      setDate(selectedDate);
    }
  }, [initialShift, selectedDate]);

  if (!isOpen) return null;

  const handlePresetChange = (presetId: number) => {
    setSelectedPresetId(presetId);
    const preset = STAFF_PRESETS.find(p => p.staffId === presetId);
    if (preset) {
      setStaffName(preset.staffName);
      setStaffEmail(preset.staffEmail);
      setStaffRole(preset.staffRole);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const slot = SHIFT_SLOTS[slotKey];
    onAssign({
      date,
      slotKey,
      slotName: slot.name,
      startTime: slot.startTime,
      endTime: slot.endTime,
      staffId: selectedPresetId,
      staffName,
      staffEmail,
      staffRole,
    });
    onClose();
  };

  return (
    <div className="shift-modal-scrim" data-testid="assign-shift-modal" role="dialog" aria-modal="true">
      <div className="shift-modal">
        <div className="shift-modal-header">
          <h3>
            <UserCheck size={18} className="text-amber-500" />
            <span>Phân công Ca trực Nhân sự</span>
          </h3>
          <button
            type="button"
            className="shift-modal-close"
            onClick={onClose}
            aria-label="Đóng"
            data-testid="btn-close-assign-modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="shift-modal-body">
            <div className="shift-modal-field">
              <label htmlFor="assign-date">Ngày trực:</label>
              <input
                id="assign-date"
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
                data-testid="assign-date-input"
              />
            </div>

            <div className="shift-modal-field">
              <label htmlFor="assign-slot">Khung ca trực:</label>
              <select
                id="assign-slot"
                value={slotKey}
                onChange={e => setSlotKey(e.target.value as ShiftSlotKey)}
                data-testid="assign-slot-select"
              >
                <option value="MORNING">Ca sáng (08:00 - 12:00)</option>
                <option value="AFTERNOON">Ca chiều (13:00 - 17:00)</option>
                <option value="EVENING">Ca tối (18:00 - 22:00)</option>
              </select>
            </div>

            <div className="shift-modal-field">
              <label htmlFor="assign-preset">Chọn nhân sự phụ trách:</label>
              <select
                id="assign-preset"
                value={selectedPresetId}
                onChange={e => handlePresetChange(Number(e.target.value))}
                data-testid="assign-staff-preset-select"
              >
                {STAFF_PRESETS.map(preset => (
                  <option key={preset.staffId} value={preset.staffId}>
                    {preset.staffName} ({preset.staffRole}) - {preset.staffEmail}
                  </option>
                ))}
              </select>
            </div>

            <div className="shift-modal-field">
              <label htmlFor="assign-staff-name">Họ và tên nhân sự:</label>
              <input
                id="assign-staff-name"
                type="text"
                value={staffName}
                onChange={e => setStaffName(e.target.value)}
                required
                data-testid="assign-staff-name-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="shift-modal-field">
                <label htmlFor="assign-staff-email">Email:</label>
                <input
                  id="assign-staff-email"
                  type="email"
                  value={staffEmail}
                  onChange={e => setStaffEmail(e.target.value)}
                  required
                  data-testid="assign-staff-email-input"
                />
              </div>

              <div className="shift-modal-field">
                <label htmlFor="assign-staff-role">Vai trò:</label>
                <select
                  id="assign-staff-role"
                  value={staffRole}
                  onChange={e => setStaffRole(e.target.value as StaffRole)}
                  data-testid="assign-staff-role-select"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="MODERATOR">MODERATOR</option>
                </select>
              </div>
            </div>
          </div>

          <div className="shift-modal-footer">
            <button
              type="button"
              className="modal-btn modal-btn-cancel"
              onClick={onClose}
              data-testid="btn-cancel-assign"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="modal-btn modal-btn-primary"
              data-testid="btn-confirm-assign"
            >
              <UserCheck size={15} />
              <span>Lưu phân công</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
