import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  ClipboardList,
  History,
  PlusCircle,
  RotateCcw,
  Shield,
  Users,
  CheckCircle,
} from 'lucide-react';
import type { ShiftAssignment, AttendanceRecord, StaffRole } from '../types';
import { shiftService } from '../shiftService';
import {
  addDaysToIsoDate,
  formatVietnamIsoDate,
  getVietnamDayOfWeek,
} from '../calendarUtils';
import { ShiftCard } from './ShiftCard';
import { CheckInModal } from './CheckInModal';
import { CheckOutModal } from './CheckOutModal';
import { AssignShiftModal } from './AssignShiftModal';
import { AttendanceHistoryTable } from './AttendanceHistoryTable';
import '../shifts.css';

export interface ShiftRosterViewProps {
  currentUserRole?: StaffRole | string;
  currentUserId?: number;
  currentUserName?: string;
}

export const ShiftRosterView: React.FC<ShiftRosterViewProps> = ({
  currentUserRole: propRole,
  currentUserId: propUserId,
  currentUserName: propUserName,
}) => {
  // Session resolution from prop or localStorage
  const sessionUser = useMemo(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const u = localStorage.getItem('user');
        if (u) return JSON.parse(u);
      } catch {
        // fallback
      }
    }
    return null;
  }, []);

  const userId = propUserId ?? sessionUser?.id ?? 1;
  const rawRole = (propRole ?? (sessionUser?.roles?.[0] || 'ADMIN')).toUpperCase();
  const isAdmin = rawRole.includes('ADMIN');

  // Active view tab: 'roster' | 'attendance'
  const [activeTab, setActiveTab] = useState<'roster' | 'attendance'>('roster');

  // Selected date state
  const [selectedDate, setSelectedDate] = useState<string>(() => formatVietnamIsoDate());

  // Data states
  const [shifts, setShifts] = useState<ShiftAssignment[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);

  // Modals state
  const [activeCheckInShift, setActiveCheckInShift] = useState<ShiftAssignment | null>(null);
  const [activeCheckOutShift, setActiveCheckOutShift] = useState<ShiftAssignment | null>(null);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState<boolean>(false);
  const [shiftToReassign, setShiftToReassign] = useState<ShiftAssignment | null>(null);

  // Load shifts and attendance
  const refreshData = () => {
    const dailyShifts = shiftService.getShiftsForDate(selectedDate);
    setShifts(dailyShifts);
    const history = shiftService.getAttendanceHistory();
    setAttendanceRecords(history);
  };

  useEffect(() => {
    refreshData();
  }, [selectedDate]);

  // Date Navigation handlers
  const handlePrevDay = () => {
    setSelectedDate(prev => addDaysToIsoDate(prev, -1));
  };

  const handleNextDay = () => {
    setSelectedDate(prev => addDaysToIsoDate(prev, 1));
  };

  const handleToday = () => {
    setSelectedDate(formatVietnamIsoDate());
  };

  // CheckIn / CheckOut handlers
  const handleConfirmCheckIn = (notes?: string) => {
    if (!activeCheckInShift) return;
    shiftService.checkIn(activeCheckInShift.id, notes);
    setActiveCheckInShift(null);
    refreshData();
  };

  const handleConfirmCheckOut = (notes?: string) => {
    if (!activeCheckOutShift) return;
    shiftService.checkOut(activeCheckOutShift.id, notes);
    setActiveCheckOutShift(null);
    refreshData();
  };

  const handleSaveAssignment = (
    data: Omit<ShiftAssignment, 'id' | 'status' | 'checkInTime' | 'checkOutTime' | 'dutyNotes' | 'handoverNotes'>
  ) => {
    shiftService.assignShift(data);
    setIsAssignModalOpen(false);
    setShiftToReassign(null);
    refreshData();
  };

  const handleResetSeed = () => {
    if (window.confirm('Khôi phục dữ liệu ca trực mẫu của tuần này?')) {
      shiftService.resetRosterToSeed();
      refreshData();
    }
  };

  // Stats calculation
  const stats = useMemo(() => {
    const totalToday = shifts.length;
    const onDutyCount = shifts.filter(s => s.status === 'ON_DUTY').length;
    const completedCount = shifts.filter(s => s.status === 'COMPLETED').length;
    return { totalToday, onDutyCount, completedCount };
  }, [shifts]);

  const dateDisplay = useMemo(() => {
    const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const dayName = days[getVietnamDayOfWeek(selectedDate)] ?? '';
    const [year, month, day] = selectedDate.split('-');
    if (!year || !month || !day) return selectedDate;
    return `${dayName}, ngày ${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
  }, [selectedDate]);

  return (
    <div className="shifts-container" data-testid="shift-roster-view">
      {/* Top Header */}
      <div className="shifts-header">
        <div className="shifts-header-info">
          <h2>
            <CalendarIcon size={22} className="text-amber-500" />
            <span>Lịch trực & Điểm danh Nhân sự STU</span>
          </h2>
          <p>
            Phân công giám sát ca trực sáng, chiều, tối cho Quản trị viên và Điều hành viên. Tích
            hợp Google Calendar và xuất tập tin .ics.
          </p>
        </div>

        <div className="shifts-header-actions">
          {/* View Mode Tabs */}
          <div className="shifts-tabs" role="tablist">
            <button
              type="button"
              className={`shifts-tab-btn ${activeTab === 'roster' ? 'active' : ''}`}
              onClick={() => setActiveTab('roster')}
              data-testid="tab-roster-btn"
              role="tab"
              aria-selected={activeTab === 'roster'}
            >
              <ClipboardList size={16} />
              <span>Lịch trực (Roster)</span>
            </button>
            <button
              type="button"
              className={`shifts-tab-btn ${activeTab === 'attendance' ? 'active' : ''}`}
              onClick={() => setActiveTab('attendance')}
              data-testid="tab-attendance-btn"
              role="tab"
              aria-selected={activeTab === 'attendance'}
            >
              <History size={16} />
              <span>Lịch sử điểm danh (Log)</span>
            </button>
          </div>

          {/* Admin Actions */}
          {isAdmin && (
            <button
              type="button"
              className="date-nav-btn primary"
              onClick={() => {
                setShiftToReassign(null);
                setIsAssignModalOpen(true);
              }}
              data-testid="btn-add-assignment"
            >
              <PlusCircle size={15} />
              <span>Phân công mới</span>
            </button>
          )}

          <button
            type="button"
            className="date-nav-btn"
            onClick={handleResetSeed}
            title="Tải lại dữ liệu mẫu tuần"
            data-testid="btn-reset-seed"
          >
            <RotateCcw size={14} />
            <span>Đặt lại mẫu</span>
          </button>
        </div>
      </div>

      {/* Date Navigator Bar */}
      <div className="shifts-date-nav">
        <div className="date-nav-controls">
          <button
            type="button"
            className="date-nav-btn"
            onClick={handlePrevDay}
            data-testid="btn-prev-day"
            title="Ngày trước"
          >
            <ChevronLeft size={16} />
            <span>Trước</span>
          </button>
          <button
            type="button"
            className="date-nav-btn"
            onClick={handleToday}
            data-testid="btn-today"
          >
            Hôm nay
          </button>
          <button
            type="button"
            className="date-nav-btn"
            onClick={handleNextDay}
            data-testid="btn-next-day"
            title="Ngày tiếp theo"
          >
            <span>Sau</span>
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="date-nav-title" data-testid="date-display-label">
          <CalendarIcon size={16} className="text-amber-500" />
          <span>{dateDisplay}</span>
        </div>

        <div className="date-nav-picker">
          <input
            type="date"
            value={selectedDate}
            onChange={e => e.target.value && setSelectedDate(e.target.value)}
            data-testid="date-picker-input"
            aria-label="Chọn ngày trực"
          />
        </div>
      </div>

      {/* Tab 1: Roster Grid */}
      {activeTab === 'roster' && (
        <section data-testid="roster-tab-content">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Tổng số ca trong ngày
                </span>
                <strong className="block text-2xl font-bold text-slate-900 mt-1">
                  {stats.totalToday} ca
                </strong>
              </div>
              <Clock size={28} className="text-amber-500 opacity-75" />
            </div>

            <div className="bg-white border border-emerald-200 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                  Đang trực (On Duty)
                </span>
                <strong className="block text-2xl font-bold text-emerald-800 mt-1">
                  {stats.onDutyCount} nhân sự
                </strong>
              </div>
              <Users size={28} className="text-emerald-500 opacity-75" />
            </div>

            <div className="bg-white border border-blue-200 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
                  Đã hoàn thành (Done)
                </span>
                <strong className="block text-2xl font-bold text-blue-800 mt-1">
                  {stats.completedCount} ca
                </strong>
              </div>
              <CheckCircle size={28} className="text-blue-500 opacity-75" />
            </div>
          </div>

          <div className="shifts-grid" data-testid="shifts-grid">
            {shifts.map(shift => (
              <ShiftCard
                key={shift.id}
                shift={shift}
                isAdmin={isAdmin}
                canOperate={isAdmin || shift.staffId === userId}
                onCheckIn={s => setActiveCheckInShift(s)}
                onCheckOut={s => setActiveCheckOutShift(s)}
                onReassign={s => {
                  setShiftToReassign(s);
                  setIsAssignModalOpen(true);
                }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Tab 2: Attendance Log */}
      {activeTab === 'attendance' && (
        <section data-testid="attendance-tab-content">
          <AttendanceHistoryTable records={attendanceRecords} />
        </section>
      )}

      {/* Modals */}
      {activeCheckInShift && (
        <CheckInModal
          shift={activeCheckInShift}
          isOpen={Boolean(activeCheckInShift)}
          onClose={() => setActiveCheckInShift(null)}
          onConfirm={handleConfirmCheckIn}
        />
      )}

      {activeCheckOutShift && (
        <CheckOutModal
          shift={activeCheckOutShift}
          isOpen={Boolean(activeCheckOutShift)}
          onClose={() => setActiveCheckOutShift(null)}
          onConfirm={handleConfirmCheckOut}
        />
      )}

      {isAssignModalOpen && (
        <AssignShiftModal
          initialShift={shiftToReassign}
          selectedDate={selectedDate}
          isOpen={isAssignModalOpen}
          onClose={() => {
            setIsAssignModalOpen(false);
            setShiftToReassign(null);
          }}
          onAssign={handleSaveAssignment}
        />
      )}
    </div>
  );
};
