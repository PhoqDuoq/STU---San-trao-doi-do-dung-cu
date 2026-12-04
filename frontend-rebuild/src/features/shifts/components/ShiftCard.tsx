import React from 'react';
import {
  Clock,
  User,
  Calendar,
  Download,
  ExternalLink,
  LogIn,
  LogOut,
  Edit3,
  Sun,
  Sunset,
  Moon,
  CheckCircle2,
} from 'lucide-react';
import type { ShiftAssignment } from '../types';
import { buildGoogleCalendarUrl, downloadIcsFile } from '../calendarUtils';

export interface ShiftCardProps {
  shift: ShiftAssignment;
  isAdmin?: boolean;
  canOperate?: boolean;
  onCheckIn?: (shift: ShiftAssignment) => void;
  onCheckOut?: (shift: ShiftAssignment) => void;
  onReassign?: (shift: ShiftAssignment) => void;
}

export const ShiftCard: React.FC<ShiftCardProps> = ({
  shift,
  isAdmin = false,
  canOperate = true,
  onCheckIn,
  onCheckOut,
  onReassign,
}) => {
  const getSlotIcon = () => {
    switch (shift.slotKey) {
      case 'MORNING':
        return <Sun size={18} className="text-amber-500" />;
      case 'AFTERNOON':
        return <Sunset size={18} className="text-orange-500" />;
      case 'EVENING':
        return <Moon size={18} className="text-indigo-500" />;
    }
  };

  const getStatusPill = () => {
    switch (shift.status) {
      case 'ON_DUTY':
        return (
          <span className="shift-status-pill status-on_duty" data-testid="status-badge">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Đang trực
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="shift-status-pill status-completed" data-testid="status-badge">
            <CheckCircle2 size={12} />
            Đã hoàn thành
          </span>
        );
      case 'MISSED':
        return (
          <span className="shift-status-pill status-missed" data-testid="status-badge">
            Vắng mặt
          </span>
        );
      case 'SCHEDULED':
      default:
        return (
          <span className="shift-status-pill status-scheduled" data-testid="status-badge">
            <Clock size={12} />
            Lên lịch
          </span>
        );
    }
  };

  const gcalUrl = buildGoogleCalendarUrl(shift);

  return (
    <article
      className={`shift-card status-${shift.status.toLowerCase().replace('_', '-')}`}
      data-testid={`shift-card-${shift.id}`}
    >
      <div className="shift-card-header">
        <div className="slot-info-badge">
          {getSlotIcon()}
          <span>{shift.slotName}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="slot-time">
            <Clock size={12} />
            {shift.startTime} - {shift.endTime}
          </span>
          {getStatusPill()}
        </div>
      </div>

      <div className="shift-staff-box">
        <div className="shift-staff-avatar" aria-hidden="true">
          {shift.staffName.charAt(0).toUpperCase()}
        </div>
        <div className="shift-staff-meta">
          <div className="shift-staff-name" title={shift.staffName}>
            {shift.staffName}
          </div>
          <div className="shift-staff-sub">
            <span className={`role-tag ${shift.staffRole.toLowerCase()}`}>{shift.staffRole}</span>
            <span className="shift-staff-email" title={shift.staffEmail}>
              {shift.staffEmail}
            </span>
          </div>
        </div>
      </div>

      {shift.dutyNotes && (
        <div className="shift-notes-box" data-testid="shift-duty-notes">
          <strong>Ghi chú vào ca:</strong> {shift.dutyNotes}
        </div>
      )}

      {shift.handoverNotes && (
        <div className="shift-notes-box" data-testid="shift-handover-notes">
          <strong>Ghi chú bàn giao:</strong> {shift.handoverNotes}
        </div>
      )}

      <div className="shift-card-actions">
        {/* Main duty action button */}
        {shift.status === 'SCHEDULED' && onCheckIn && canOperate && (
          <button
            type="button"
            className="shift-main-action-btn shift-checkin-btn"
            onClick={() => onCheckIn(shift)}
            data-testid={`btn-checkin-${shift.id}`}
          >
            <LogIn size={15} />
            <span>Vào ca (Check-in)</span>
          </button>
        )}

        {shift.status === 'ON_DUTY' && onCheckOut && canOperate && (
          <button
            type="button"
            className="shift-main-action-btn shift-checkout-btn"
            onClick={() => onCheckOut(shift)}
            data-testid={`btn-checkout-${shift.id}`}
          >
            <LogOut size={15} />
            <span>Tan ca (Check-out)</span>
          </button>
        )}

        {/* Calendar integration links */}
        <div className="shift-calendar-links">
          <a
            href={gcalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shift-cal-btn"
            title="Thêm vào Google Calendar mà không cần đăng nhập API"
            data-testid={`link-gcal-${shift.id}`}
          >
            <Calendar size={13} className="text-amber-500" />
            <span>Google Calendar</span>
            <ExternalLink size={10} className="text-slate-400" />
          </a>

          <button
            type="button"
            className="shift-cal-btn"
            onClick={() => downloadIcsFile(shift)}
            title="Tải tập tin lịch tiêu chuẩn .ics cho Outlook, Apple Calendar, Google Calendar"
            data-testid={`btn-ics-${shift.id}`}
          >
            <Download size={13} className="text-blue-500" />
            <span>Tải .ics</span>
          </button>
        </div>

        {/* Reassign action for Admin */}
        {isAdmin && onReassign && (
          <button
            type="button"
            className="shift-reassign-btn"
            onClick={() => onReassign(shift)}
            data-testid={`btn-reassign-${shift.id}`}
          >
            <Edit3 size={12} />
            <span>Đổi người trực</span>
          </button>
        )}
      </div>
    </article>
  );
};
