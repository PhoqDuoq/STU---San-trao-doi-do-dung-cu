import React, { useState, useEffect } from 'react';
import { ShieldCheck, LogOut, Shield } from 'lucide-react';
import { shiftService } from '../shiftService';
import type { ShiftAssignment } from '../types';

export interface DutyStatusBadgeProps {
  staffId?: number;
  onQuickCheckOut?: (shift: ShiftAssignment) => void;
  onClick?: () => void;
}

export const DutyStatusBadge: React.FC<DutyStatusBadgeProps> = ({
  staffId: propStaffId,
  onQuickCheckOut,
  onClick,
}) => {
  const [activeShift, setActiveShift] = useState<ShiftAssignment | null>(null);

  // Determine current user ID if not explicitly provided
  const getEffectiveStaffId = (): number | null => {
    if (propStaffId !== undefined) return propStaffId;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          if (user && user.id) return user.id;
        }
      } catch {
        return null;
      }
    }
    return null;
  };

  useEffect(() => {
    const updateActiveShift = () => {
      const id = getEffectiveStaffId();
      if (id !== null) {
        const shift = shiftService.getActiveDutyForStaff(id);
        setActiveShift(shift);
      } else {
        setActiveShift(null);
      }
    };

    updateActiveShift();

    if (typeof window !== 'undefined') {
      window.addEventListener('stu:shift-updated', updateActiveShift);
      return () => {
        window.removeEventListener('stu:shift-updated', updateActiveShift);
      };
    }
  }, [propStaffId]);

  if (activeShift) {
    return (
      <div
        className="duty-status-badge on-duty"
        data-testid="duty-status-badge-active"
        onClick={onClick}
        role="button"
        tabIndex={0}
        title={`Bạn đang trực ${activeShift.slotName} (${activeShift.startTime} - ${activeShift.endTime})`}
      >
        <span className="duty-dot" />
        <span className="font-semibold text-emerald-800">
          Đang trực: {activeShift.slotName}
        </span>
        {onQuickCheckOut && (
          <button
            type="button"
            className="quick-checkout-btn"
            onClick={e => {
              e.stopPropagation();
              onQuickCheckOut(activeShift);
            }}
            title="Tan ca nhanh"
            data-testid="quick-checkout-btn"
          >
            Tan ca
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="duty-status-badge off-duty"
      data-testid="duty-status-badge-inactive"
      onClick={onClick}
      role="button"
      tabIndex={0}
      title="Hiện tại bạn không trong ca trực nào"
    >
      <span className="duty-dot" />
      <span>Ngoại ca trực</span>
    </div>
  );
};
