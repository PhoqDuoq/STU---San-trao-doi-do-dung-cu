import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { ShiftAssignment, AttendanceRecord } from './types';
import {
  buildGoogleCalendarUrl,
  generateIcsCalendar,
  downloadIcsFile,
  parseVietnamDateTimeToUtc,
  formatUtcIsoCompact,
  escapeIcsText,
  formatVietnamIsoDate,
  addDaysToIsoDate,
  getVietnamDayOfWeek,
  formatVietnamTimeDate,
} from './calendarUtils';
import {
  shiftService,
  STORAGE_KEY_ROSTER,
  STORAGE_KEY_ATTENDANCE,
  SHIFT_SLOTS,
  STAFF_PRESETS,
  generateSeedData,
} from './shiftService';
import { ShiftCard } from './components/ShiftCard';
import { CheckInModal } from './components/CheckInModal';
import { CheckOutModal } from './components/CheckOutModal';
import { DutyStatusBadge } from './components/DutyStatusBadge';
import { AttendanceHistoryTable } from './components/AttendanceHistoryTable';
import { AssignShiftModal } from './components/AssignShiftModal';
import { ShiftRosterView } from './components/ShiftRosterView';

describe('Milestone 1: Calendar Integration Utils', () => {
  const sampleShift: ShiftAssignment = {
    id: 'shift-2026-11-25-morning',
    date: '2026-11-25',
    slotKey: 'MORNING',
    slotName: 'Ca sáng',
    startTime: '08:00',
    endTime: '12:00',
    staffId: 1,
    staffName: 'Admin STU',
    staffEmail: 'admin@stu.edu.vn',
    staffRole: 'ADMIN',
    status: 'SCHEDULED',
    checkInTime: null,
    checkOutTime: null,
    dutyNotes: 'Ghi chú kiểm duyệt sáng',
    handoverNotes: null,
  };

  it('converts Vietnam local time (UTC+7) to UTC correctly across dates', () => {
    // 08:00 local Vietnam on 2026-11-25 is 01:00 UTC
    const startUtc = parseVietnamDateTimeToUtc('2026-11-25', '08:00');
    expect(startUtc.toISOString()).toBe('2026-11-25T01:00:00.000Z');
    expect(formatUtcIsoCompact(startUtc)).toBe('20261125T010000Z');

    // 12:00 local Vietnam on 2026-11-25 is 05:00 UTC
    const endUtc = parseVietnamDateTimeToUtc('2026-11-25', '12:00');
    expect(endUtc.toISOString()).toBe('2026-11-25T05:00:00.000Z');
    expect(formatUtcIsoCompact(endUtc)).toBe('20261125T050000Z');

    // Evening shift: 18:00 to 22:00 local is 11:00Z to 15:00Z
    const eveningStart = parseVietnamDateTimeToUtc('2026-11-25', '18:00');
    expect(eveningStart.toISOString()).toBe('2026-11-25T11:00:00.000Z');
    expect(formatUtcIsoCompact(eveningStart)).toBe('20261125T110000Z');
  });

  it('builds a valid OAuth2-free Google Calendar URL with correct parameters and timezone', () => {
    const urlString = buildGoogleCalendarUrl(sampleShift);
    expect(urlString).toContain('https://calendar.google.com/calendar/render?');

    const url = new URL(urlString);
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('dates')).toBe('20261125T010000Z/20261125T050000Z');
    expect(url.searchParams.get('location')).toBe('STU Campus / Online Moderation');
    expect(url.searchParams.get('ctz')).toBe('Asia/Ho_Chi_Minh');

    const title = url.searchParams.get('text');
    expect(title).toContain('Ca sáng');
    expect(title).toContain('Admin STU');

    const details = url.searchParams.get('details');
    expect(details).toContain('admin@stu.edu.vn');
    expect(details).toContain('ADMIN');
    expect(details).toContain('Ghi chú kiểm duyệt sáng');
  });

  it('generates a valid RFC 5545 iCalendar (.ics) string with required blocks and CRLF', () => {
    const ics = generateIcsCalendar(sampleShift);

    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('PRODID:-//STU//Duty Shift Roster//VI\r\n');
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('UID:shift-shift-2026-11-25-morning-20261125T010000Z@stu.edu.vn\r\n');
    expect(ics).toContain('DTSTART:20261125T010000Z\r\n');
    expect(ics).toContain('DTEND:20261125T050000Z\r\n');
    expect(ics).toContain('SUMMARY:[STU] Ca trực: Ca sáng - Admin STU\r\n');
    expect(ics).toContain('LOCATION:STU Campus / Online Moderation\r\n');
    expect(ics).toContain('END:VEVENT\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
  });

  it('triggers a browser file download with filename shift-<date>-<slotKey>.ics', () => {
    const createObjectURLMock = vi.fn().mockReturnValue('blob:http://localhost/dummy');
    const revokeObjectURLMock = vi.fn();
    window.URL.createObjectURL = createObjectURLMock;
    window.URL.revokeObjectURL = revokeObjectURLMock;

    let downloadedFilename = '';
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      downloadedFilename = this.download;
    });

    downloadIcsFile(sampleShift);

    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(downloadedFilename).toBe('shift-2026-11-25-MORNING.ics');
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:http://localhost/dummy');

    clickSpy.mockRestore();
  });
});

describe('Milestone 1: Shift Service Engine', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('initializes 7 days of weekly shifts and attendance in localStorage on first access', () => {
    const roster = shiftService.getRoster();
    expect(roster.length).toBe(21); // 7 days * 3 slots

    const storedRoster = localStorage.getItem(STORAGE_KEY_ROSTER);
    expect(storedRoster).not.toBeNull();
    const parsed = JSON.parse(storedRoster!);
    expect(parsed.length).toBe(21);

    const attendance = shiftService.getAttendanceHistory();
    expect(Array.isArray(attendance)).toBe(true);
  });

  it('returns shifts for a specific date sorted by slot order', () => {
    const roster = shiftService.getRoster();
    const targetDate = roster[0].date;
    const dayShifts = shiftService.getShiftsForDate(targetDate);

    expect(dayShifts.length).toBe(3);
    expect(dayShifts[0].slotKey).toBe('MORNING');
    expect(dayShifts[1].slotKey).toBe('AFTERNOON');
    expect(dayShifts[2].slotKey).toBe('EVENING');
  });

  it('performs checkIn: updates shift status to ON_DUTY, records checkInTime, notes, and attendance record', () => {
    const roster = shiftService.getRoster();
    const targetShift = roster.find(s => s.status === 'SCHEDULED') || roster[0];

    const result = shiftService.checkIn(targetShift.id, 'Bắt đầu ca trực buổi sáng');
    expect(result.success).toBe(true);
    expect(result.assignment.status).toBe('ON_DUTY');
    expect(result.assignment.checkInTime).not.toBeNull();
    expect(result.assignment.dutyNotes).toBe('Bắt đầu ca trực buổi sáng');

    expect(result.attendance.shiftId).toBe(targetShift.id);
    expect(result.attendance.status).toBe('ON_DUTY');
    expect(result.attendance.dutyNotes).toBe('Bắt đầu ca trực buổi sáng');
    expect(result.attendance.checkOutTime).toBeNull();

    // Verify localStorage persistence
    const reloaded = shiftService.getShiftsForDate(targetShift.date);
    const updatedInStorage = reloaded.find(s => s.id === targetShift.id);
    expect(updatedInStorage?.status).toBe('ON_DUTY');
    expect(updatedInStorage?.checkInTime).toBe(result.assignment.checkInTime);
  });

  it('performs checkOut: transitions status to COMPLETED, records checkOutTime, handover notes, and calculates duration', () => {
    const roster = shiftService.getRoster();
    const targetShift = roster.find(s => s.status === 'SCHEDULED') || roster[0];

    // Check in first
    shiftService.checkIn(targetShift.id, 'Ghi chú vào ca');

    // Then check out
    const result = shiftService.checkOut(targetShift.id, 'Hoàn thành bàn giao ca');
    expect(result.success).toBe(true);
    expect(result.assignment.status).toBe('COMPLETED');
    expect(result.assignment.checkOutTime).not.toBeNull();
    expect(result.assignment.handoverNotes).toBe('Hoàn thành bàn giao ca');

    expect(result.attendance.status).toBe('COMPLETED');
    expect(result.attendance.checkOutTime).not.toBeNull();
    expect(result.attendance.durationMinutes).toBeGreaterThanOrEqual(1);
    expect(result.attendance.handoverNotes).toBe('Hoàn thành bàn giao ca');
  });

  it('filters attendance history by date, staffId, and role', () => {
    // Seed data
    const seed = generateSeedData();
    localStorage.setItem(STORAGE_KEY_ROSTER, JSON.stringify(seed.roster));

    const mockAttendance: AttendanceRecord[] = [
      {
        id: 'att-1',
        shiftId: 'shift-1',
        date: '2026-11-20',
        slotKey: 'MORNING',
        slotName: 'Ca sáng',
        staffId: 1,
        staffName: 'Admin STU',
        staffRole: 'ADMIN',
        checkInTime: '2026-11-20T08:00:00Z',
        checkOutTime: '2026-11-20T12:00:00Z',
        durationMinutes: 240,
        status: 'COMPLETED',
        dutyNotes: 'Ổn định',
        handoverNotes: 'Xong',
        createdAt: '2026-11-20T08:00:00Z',
      },
      {
        id: 'att-2',
        shiftId: 'shift-2',
        date: '2026-11-21',
        slotKey: 'AFTERNOON',
        slotName: 'Ca chiều',
        staffId: 2,
        staffName: 'Nguyễn Thị Lan',
        staffRole: 'MODERATOR',
        checkInTime: '2026-11-21T13:00:00Z',
        checkOutTime: '2026-11-21T17:00:00Z',
        durationMinutes: 240,
        status: 'COMPLETED',
        dutyNotes: 'Duyệt 10 tin',
        handoverNotes: 'Xong ca',
        createdAt: '2026-11-21T13:00:00Z',
      },
    ];
    localStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify(mockAttendance));

    // Filter by date
    const byDate = shiftService.getAttendanceHistory({ date: '2026-11-20' });
    expect(byDate.length).toBe(1);
    expect(byDate[0].staffName).toBe('Admin STU');

    // Filter by staffId
    const byStaff = shiftService.getAttendanceHistory({ staffId: 2 });
    expect(byStaff.length).toBe(1);
    expect(byStaff[0].staffName).toBe('Nguyễn Thị Lan');

    // Filter by role
    const byAdmin = shiftService.getAttendanceHistory({ role: 'ADMIN' });
    expect(byAdmin.length).toBe(1);
    expect(byAdmin[0].staffRole).toBe('ADMIN');

    const byMod = shiftService.getAttendanceHistory({ role: 'MODERATOR' });
    expect(byMod.length).toBe(1);
    expect(byMod[0].staffRole).toBe('MODERATOR');
  });

  it('assigns or updates a shift via assignShift', () => {
    const futureDate = addDaysToIsoDate(formatVietnamIsoDate(), 7);
    const updated = shiftService.assignShift({
      date: futureDate,
      slotKey: 'EVENING',
      slotName: 'Ca tối',
      startTime: '18:00',
      endTime: '22:00',
      staffId: 2,
      staffName: 'Nguyễn Thị Lan',
      staffEmail: 'mod.lan@stu.edu.vn',
      staffRole: 'MODERATOR',
    });

    expect(updated.id).toBe(`shift-${futureDate}-evening`);
    expect(updated.staffName).toBe('Nguyễn Thị Lan');
    expect(updated.status).toBe('SCHEDULED');

    const shifts = shiftService.getShiftsForDate(futureDate);
    expect(shifts.some(s => s.id === updated.id)).toBe(true);
  });

  it('detects active duty via getActiveDutyForStaff', () => {
    const roster = shiftService.getRoster();
    const target = roster.find(s => s.staffId === 2 && s.status === 'SCHEDULED') || roster.find(s => s.status === 'SCHEDULED')!;

    expect(shiftService.getActiveDutyForStaff(target.staffId)).toBeNull();

    shiftService.checkIn(target.id, 'Đang trực kiểm tra');
    const active = shiftService.getActiveDutyForStaff(target.staffId);
    expect(active).not.toBeNull();
    expect(active?.id).toBe(target.id);
    expect(active?.status).toBe('ON_DUTY');
  });
});

describe('Milestone 1: UI Components', () => {
  const sampleShift: ShiftAssignment = {
    id: 'shift-test-1',
    date: '2026-11-25',
    slotKey: 'MORNING',
    slotName: 'Ca sáng',
    startTime: '08:00',
    endTime: '12:00',
    staffId: 1,
    staffName: 'Admin STU',
    staffEmail: 'admin@stu.edu.vn',
    staffRole: 'ADMIN',
    status: 'SCHEDULED',
    checkInTime: null,
    checkOutTime: null,
    dutyNotes: null,
    handoverNotes: null,
  };

  it('renders ShiftCard with details and fires onCheckIn when clicked', () => {
    const onCheckIn = vi.fn();
    const onReassign = vi.fn();

    render(
      <ShiftCard
        shift={sampleShift}
        isAdmin={true}
        canOperate={true}
        onCheckIn={onCheckIn}
        onReassign={onReassign}
      />
    );

    expect(screen.getByText('Ca sáng')).toBeInTheDocument();
    expect(screen.getByText('08:00 - 12:00')).toBeInTheDocument();
    expect(screen.getByText('Admin STU')).toBeInTheDocument();
    expect(screen.getByText('admin@stu.edu.vn')).toBeInTheDocument();
    expect(screen.getByTestId('status-badge')).toHaveTextContent('Lên lịch');

    const checkInBtn = screen.getByTestId('btn-checkin-shift-test-1');
    expect(checkInBtn).toBeInTheDocument();
    fireEvent.click(checkInBtn);
    expect(onCheckIn).toHaveBeenCalledWith(sampleShift);

    const reassignBtn = screen.getByTestId('btn-reassign-shift-test-1');
    fireEvent.click(reassignBtn);
    expect(onReassign).toHaveBeenCalledWith(sampleShift);

    // Google Calendar and ICS actions exist
    const gcalLink = screen.getByTestId('link-gcal-shift-test-1');
    expect(gcalLink).toHaveAttribute('target', '_blank');
    expect(gcalLink.getAttribute('href')).toContain('calendar.google.com');

    const icsBtn = screen.getByTestId('btn-ics-shift-test-1');
    expect(icsBtn).toBeInTheDocument();
  });

  it('renders ShiftCard in ON_DUTY status with checkout button', () => {
    const onCheckOut = vi.fn();
    const onDutyShift: ShiftAssignment = {
      ...sampleShift,
      status: 'ON_DUTY',
      checkInTime: new Date().toISOString(),
      dutyNotes: 'Đang theo dõi kiểm duyệt',
    };

    render(
      <ShiftCard
        shift={onDutyShift}
        isAdmin={false}
        canOperate={true}
        onCheckOut={onCheckOut}
      />
    );

    expect(screen.getByTestId('status-badge')).toHaveTextContent('Đang trực');
    expect(screen.getByTestId('shift-duty-notes')).toHaveTextContent('Đang theo dõi kiểm duyệt');

    const checkOutBtn = screen.getByTestId('btn-checkout-shift-test-1');
    fireEvent.click(checkOutBtn);
    expect(onCheckOut).toHaveBeenCalledWith(onDutyShift);
  });

  it('opens and submits CheckInModal with duty notes', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <CheckInModal
        shift={sampleShift}
        isOpen={true}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByText('Xác nhận Vào ca trực')).toBeInTheDocument();
    const notesInput = screen.getByTestId('checkin-notes-input');
    fireEvent.change(notesInput, { target: { value: 'Bắt đầu trực ổn định' } });

    const submitBtn = screen.getByTestId('btn-confirm-checkin');
    fireEvent.click(submitBtn);

    expect(onConfirm).toHaveBeenCalledWith('Bắt đầu trực ổn định');
    expect(onClose).toHaveBeenCalled();
  });

  it('opens and submits CheckOutModal with handover notes and duration display', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    const checkedInShift: ShiftAssignment = {
      ...sampleShift,
      status: 'ON_DUTY',
      checkInTime: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
      dutyNotes: 'Ghi chú đầu ca',
    };

    render(
      <CheckOutModal
        shift={checkedInShift}
        isOpen={true}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByText('Xác nhận Hoàn thành & Bàn giao Ca trực')).toBeInTheDocument();
    expect(screen.getByText(/Tổng thời gian trực/i)).toBeInTheDocument();

    const notesInput = screen.getByTestId('checkout-notes-input');
    fireEvent.change(notesInput, { target: { value: 'Bàn giao 10 tin duyệt' } });

    const submitBtn = screen.getByTestId('btn-confirm-checkout');
    fireEvent.click(submitBtn);

    expect(onConfirm).toHaveBeenCalledWith('Bàn giao 10 tin duyệt');
    expect(onClose).toHaveBeenCalled();
  });

  it('DutyStatusBadge displays active indicator when staff is ON_DUTY and inactive when off-duty', () => {
    localStorage.clear();
    const roster = shiftService.getRoster();
    const shift = roster.find(s => s.status === 'SCHEDULED') || roster[0];

    // Initially off duty
    const { rerender } = render(<DutyStatusBadge staffId={shift.staffId} />);
    expect(screen.getByTestId('duty-status-badge-inactive')).toBeInTheDocument();
    expect(screen.getByText('Ngoại ca trực')).toBeInTheDocument();

    // Check in the staff
    shiftService.checkIn(shift.id, 'Bắt đầu trực');

    rerender(<DutyStatusBadge staffId={shift.staffId} />);
    expect(screen.getByTestId('duty-status-badge-active')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Đang trực: ${shift.slotName}`, 'i'))).toBeInTheDocument();
  });

  it('AttendanceHistoryTable filters records by query, role, and date', async () => {
    const records: AttendanceRecord[] = [
      {
        id: 'att-1',
        shiftId: 'shift-1',
        date: '2026-11-24',
        slotKey: 'MORNING',
        slotName: 'Ca sáng',
        staffId: 1,
        staffName: 'Admin STU',
        staffRole: 'ADMIN',
        checkInTime: '2026-11-24T08:00:00Z',
        checkOutTime: '2026-11-24T12:00:00Z',
        durationMinutes: 240,
        status: 'COMPLETED',
        dutyNotes: 'Bắt đầu tuần',
        handoverNotes: 'Xong',
        createdAt: '2026-11-24T08:00:00Z',
      },
      {
        id: 'att-2',
        shiftId: 'shift-2',
        date: '2026-11-25',
        slotKey: 'AFTERNOON',
        slotName: 'Ca chiều',
        staffId: 2,
        staffName: 'Nguyễn Thị Lan',
        staffRole: 'MODERATOR',
        checkInTime: '2026-11-25T13:00:00Z',
        checkOutTime: '2026-11-25T17:00:00Z',
        durationMinutes: 240,
        status: 'COMPLETED',
        dutyNotes: 'Kiểm tra sinh viên',
        handoverNotes: 'Đầy đủ',
        createdAt: '2026-11-25T13:00:00Z',
      },
    ];

    render(<AttendanceHistoryTable records={records} />);

    expect(screen.getByText('Admin STU')).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Thị Lan')).toBeInTheDocument();

    // Filter by search text
    const searchInput = screen.getByTestId('attendance-search-input');
    fireEvent.change(searchInput, { target: { value: 'Lan' } });

    expect(screen.queryByText('Admin STU')).not.toBeInTheDocument();
    expect(screen.getByText('Nguyễn Thị Lan')).toBeInTheDocument();

    // Clear search
    fireEvent.change(searchInput, { target: { value: '' } });

    // Filter by role
    const roleSelect = screen.getByTestId('attendance-role-filter');
    fireEvent.change(roleSelect, { target: { value: 'ADMIN' } });

    expect(screen.getByText('Admin STU')).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn Thị Lan')).not.toBeInTheDocument();

    // View notes modal
    const viewNotesBtn = screen.getByTestId('btn-view-notes-att-1');
    fireEvent.click(viewNotesBtn);

    expect(screen.getByTestId('attendance-notes-modal')).toBeInTheDocument();
    expect(screen.getByText('Bắt đầu tuần')).toBeInTheDocument();
  });

  it('AssignShiftModal submits new assignment data', () => {
    const onAssign = vi.fn();
    const onClose = vi.fn();

    render(
      <AssignShiftModal
        selectedDate="2026-11-28"
        isOpen={true}
        onClose={onClose}
        onAssign={onAssign}
      />
    );

    const slotSelect = screen.getByTestId('assign-slot-select');
    fireEvent.change(slotSelect, { target: { value: 'AFTERNOON' } });

    const submitBtn = screen.getByTestId('btn-confirm-assign');
    fireEvent.click(submitBtn);

    expect(onAssign).toHaveBeenCalledWith(
      expect.objectContaining({
        date: '2026-11-28',
        slotKey: 'AFTERNOON',
        slotName: 'Ca chiều',
      })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('ShiftRosterView handles day navigation and tab switching between Roster and Attendance Log', () => {
    render(<ShiftRosterView currentUserRole="ADMIN" currentUserId={1} />);

    expect(screen.getByTestId('shift-roster-view')).toBeInTheDocument();
    expect(screen.getByTestId('roster-tab-content')).toBeInTheDocument();

    // Next day
    const nextBtn = screen.getByTestId('btn-next-day');
    fireEvent.click(nextBtn);

    // Prev day
    const prevBtn = screen.getByTestId('btn-prev-day');
    fireEvent.click(prevBtn);

    // Switch to Attendance tab
    const attendanceTabBtn = screen.getByTestId('tab-attendance-btn');
    fireEvent.click(attendanceTabBtn);

    expect(screen.getByTestId('attendance-tab-content')).toBeInTheDocument();
    expect(screen.queryByTestId('roster-tab-content')).not.toBeInTheDocument();

    // Switch back to Roster tab
    const rosterTabBtn = screen.getByTestId('tab-roster-btn');
    fireEvent.click(rosterTabBtn);

    expect(screen.getByTestId('roster-tab-content')).toBeInTheDocument();
  });

  it('ShiftRosterView executes full check-in and check-out cycle via UI modals', async () => {
    localStorage.clear();
    const todayStr = formatVietnamIsoDate();

    render(<ShiftRosterView currentUserRole="ADMIN" currentUserId={1} />);

    // Pick first shift for today
    const shiftsToday = shiftService.getShiftsForDate(todayStr);
    const targetShift = shiftsToday[0];

    // Find and click Check-in button on the target card
    const checkInBtn = screen.getByTestId(`btn-checkin-${targetShift.id}`);
    expect(checkInBtn).toBeInTheDocument();
    fireEvent.click(checkInBtn);

    // Modal should appear
    expect(screen.getByTestId('checkin-modal')).toBeInTheDocument();
    const notesInput = screen.getByTestId('checkin-notes-input');
    fireEvent.change(notesInput, { target: { value: 'Bắt đầu trực sáng STU' } });

    // Confirm check in
    const confirmCheckInBtn = screen.getByTestId('btn-confirm-checkin');
    fireEvent.click(confirmCheckInBtn);

    // Modal closes and card updates to ON_DUTY
    await waitFor(() => {
      expect(screen.queryByTestId('checkin-modal')).not.toBeInTheDocument();
    });

    const card = screen.getByTestId(`shift-card-${targetShift.id}`);
    expect(within(card).getByTestId('status-badge')).toHaveTextContent('Đang trực');

    // Now Check-out button should be visible
    const checkOutBtn = screen.getByTestId(`btn-checkout-${targetShift.id}`);
    expect(checkOutBtn).toBeInTheDocument();
    fireEvent.click(checkOutBtn);

    // Check-out modal should appear
    expect(screen.getByTestId('checkout-modal')).toBeInTheDocument();
    const handoverInput = screen.getByTestId('checkout-notes-input');
    fireEvent.change(handoverInput, { target: { value: 'Ca trực kết thúc suôn sẻ' } });

    // Confirm check out
    const confirmCheckOutBtn = screen.getByTestId('btn-confirm-checkout');
    fireEvent.click(confirmCheckOutBtn);

    // Modal closes and card updates to COMPLETED
    await waitFor(() => {
      expect(screen.queryByTestId('checkout-modal')).not.toBeInTheDocument();
    });

    expect(within(card).getByTestId('status-badge')).toHaveTextContent('Đã hoàn thành');
  });

  it('DutyStatusBadge triggers onQuickCheckOut callback when clicked', () => {
    localStorage.clear();
    const roster = shiftService.getRoster();
    const target = roster.find(s => s.status === 'SCHEDULED') || roster[0];
    shiftService.checkIn(target.id, 'Trực để kiểm tra quick checkout');

    const onQuickCheckOut = vi.fn();
    render(<DutyStatusBadge staffId={target.staffId} onQuickCheckOut={onQuickCheckOut} />);

    const quickBtn = screen.getByTestId('quick-checkout-btn');
    fireEvent.click(quickBtn);

    expect(onQuickCheckOut).toHaveBeenCalledWith(
      expect.objectContaining({ id: target.id, status: 'ON_DUTY' })
    );
  });

  it('handles error gracefully when checking in or checking out invalid shift IDs', () => {
    expect(() => shiftService.checkIn('non-existent-id')).toThrow(
      /Không tìm thấy ca trực với mã/
    );
    expect(() => shiftService.checkOut('non-existent-id')).toThrow(
      /Không tìm thấy ca trực với mã/
    );
  });

  it('correctly filters getRoster with both startDate and endDate', () => {
    const fullRoster = shiftService.getRoster();
    const firstDate = fullRoster[0].date;
    const thirdDate = fullRoster[6].date; // 3 days in

    const filtered = shiftService.getRoster(firstDate, thirdDate);
    expect(filtered.length).toBeGreaterThan(0);
    filtered.forEach(s => {
      expect(s.date >= firstDate).toBe(true);
      expect(s.date <= thirdDate).toBe(true);
    });

    // Out of range returns empty array
    const empty = shiftService.getRoster('1999-01-01', '1999-01-02');
    expect(empty).toEqual([]);
  });

  describe('Iteration 2 Defect Remediation & Invariant Hardening', () => {
    it('escapes special characters (backslashes, semicolons, commas, newlines) per RFC 5545 §3.3.11', () => {
      expect(escapeIcsText('Test\\Value;With,Punctuation\nSecondLine')).toBe(
        'Test\\\\Value\\;With\\,Punctuation\\nSecondLine'
      );

      const shiftWithSpecialChars: ShiftAssignment = {
        ...sampleShift,
        staffName: 'Admin, STU; Tech Lead\\Specialist',
        dutyNotes: 'Notes with, comma; semicolon and\\backslash\nNew line note',
      };

      const ics = generateIcsCalendar(shiftWithSpecialChars);
      expect(ics).toContain('Admin\\, STU\\; Tech Lead\\\\Specialist');
      expect(ics).toContain('\\,');
      expect(ics).toContain('\\;');
      expect(ics).toContain('\\\\');
    });

    it('normalizes spaces to %20 in Google Calendar URLs instead of +', () => {
      const shiftWithSpaces: ShiftAssignment = {
        ...sampleShift,
        staffName: 'Trần Văn Bình',
        slotName: 'Ca Chiều',
      };

      const gcalUrl = buildGoogleCalendarUrl(shiftWithSpaces);
      expect(gcalUrl).toContain('Tr%E1%BA%A7n%20V%C4%83n%20B%C3%ACnh');
      expect(gcalUrl).not.toMatch(/Tr%E1%BA%A7n\+V%C4%83n\+B%C3%ACnh/);
    });

    it('enforces state machine guards: rejects duplicate check-in and invalid check-out transitions', () => {
      localStorage.clear();
      const roster = shiftService.getRoster();
      const shift = roster.find(s => s.status === 'SCHEDULED')!;

      // 1. Check out before check-in must fail and preserve SCHEDULED status
      const earlyCheckOut = shiftService.checkOut(shift.id, 'Check out sớm');
      expect(earlyCheckOut.success).toBe(false);
      expect(earlyCheckOut.assignment.status).toBe('SCHEDULED');

      // 2. Normal check-in succeeds
      const firstCheckIn = shiftService.checkIn(shift.id, 'Check in lần 1');
      expect(firstCheckIn.success).toBe(true);
      expect(firstCheckIn.assignment.status).toBe('ON_DUTY');
      const originalCheckInTime = firstCheckIn.assignment.checkInTime;

      // 3. Duplicate check-in while already ON_DUTY must fail and preserve checkInTime
      const dupCheckIn = shiftService.checkIn(shift.id, 'Check in lần 2');
      expect(dupCheckIn.success).toBe(false);
      expect(dupCheckIn.assignment.checkInTime).toBe(originalCheckInTime);

      // 4. Normal check-out succeeds
      const validCheckOut = shiftService.checkOut(shift.id, 'Check out hợp lệ');
      expect(validCheckOut.success).toBe(true);
      expect(validCheckOut.assignment.status).toBe('COMPLETED');

      // 5. Check-in after COMPLETED must fail
      const lateCheckIn = shiftService.checkIn(shift.id, 'Check in sau khi ca đã kết thúc');
      expect(lateCheckIn.success).toBe(false);
    });

    it('recovers gracefully from non-array corrupted JSON in localStorage', () => {
      localStorage.clear();
      // Corrupt with JSON objects that are valid JSON but not arrays
      localStorage.setItem(STORAGE_KEY_ROSTER, JSON.stringify({ notAnArray: true }));
      localStorage.setItem(STORAGE_KEY_ATTENDANCE, 'null');

      // Must not throw TypeError: roster is not iterable
      const roster = shiftService.getRoster();
      expect(Array.isArray(roster)).toBe(true);
      expect(roster.length).toBe(21);

      const history = shiftService.getAttendanceHistory();
      expect(Array.isArray(history)).toBe(true);
    });

    it('renders AttendanceHistoryTable safely without props and displays empty state', () => {
      // Render without props (records defaults to [])
      const { unmount } = render(<AttendanceHistoryTable />);
      expect(screen.getByTestId('attendance-empty-state')).toBeInTheDocument();
      expect(screen.getByText(/chưa có dữ liệu điểm danh/i)).toBeInTheDocument();
      unmount();

      // Render with empty array explicitly
      render(<AttendanceHistoryTable records={[]} />);
      expect(screen.getByTestId('attendance-empty-state')).toBeInTheDocument();
      expect(screen.getByText(/chưa có dữ liệu điểm danh/i)).toBeInTheDocument();
    });
  });

  describe('Vietnam UTC+7 Timezone Alignment Regression Tests (01:00 ICT boundary)', () => {
    beforeEach(() => {
      localStorage.clear();
      vi.useFakeTimers({ toFake: ['Date'] });
    });

    afterEach(() => {
      vi.useRealTimers();
      localStorage.clear();
    });

    it('computes canonical Vietnam UTC+7 date, weekday, day arithmetic, and clock formatting consistently', () => {
      // 2026-12-01T18:00:00.000Z === 2026-12-02 01:00:00 ICT (Wednesday)
      const instant = new Date('2026-12-01T18:00:00.000Z');
      vi.setSystemTime(instant);

      expect(formatVietnamIsoDate()).toBe('2026-12-02');
      expect(addDaysToIsoDate('2026-12-02', -1)).toBe('2026-12-01');
      expect(addDaysToIsoDate('2026-12-02', 1)).toBe('2026-12-03');
      expect(addDaysToIsoDate('2026-11-30', 1)).toBe('2026-12-01');
      expect(getVietnamDayOfWeek('2026-12-02')).toBe(3); // Wednesday
      expect(getVietnamDayOfWeek('2026-12-07')).toBe(1); // Monday
      expect(formatVietnamTimeDate(instant)).toBe('01:00 (02/12/2026)');
      expect(formatVietnamTimeDate(instant, { includeYear: false })).toBe('01:00 (02/12)');
      expect(formatVietnamTimeDate('2026-11-30T08:00:00+07:00')).toBe('08:00 (30/11/2026)');
      expect(formatVietnamTimeDate('invalid-date')).toBe('--');
    });

    it('aligns shiftService seed week, getShiftsForDate, checkIn, and ShiftRosterView at 2026-12-02 01:00 ICT', async () => {
      // 2026-12-01T18:00:00.000Z === 2026-12-02 01:00 ICT (UTC date is 2026-12-01, ICT date is 2026-12-02)
      vi.setSystemTime(new Date('2026-12-01T18:00:00.000Z'));

      const roster = shiftService.getRoster();
      expect(roster[0].date).toBe('2026-11-30');
      expect(roster[roster.length - 1].date).toBe('2026-12-06');

      const ictToday = formatVietnamIsoDate();
      expect(ictToday).toBe('2026-12-02');

      const todayShifts = shiftService.getShiftsForDate(ictToday);
      expect(todayShifts).toHaveLength(3);
      expect(todayShifts.every(s => s.status === 'SCHEDULED')).toBe(true);

      // Yesterday in ICT (2026-12-01) is COMPLETED
      const yesterdayShifts = shiftService.getShiftsForDate('2026-12-01');
      expect(yesterdayShifts.every(s => s.status === 'COMPLETED')).toBe(true);

      // ShiftRosterView opens on ICT today (2026-12-02) and permits check-in
      render(<ShiftRosterView currentUserRole="ADMIN" currentUserId={1} />);
      expect(screen.getByTestId('date-display-label')).toHaveTextContent('Thứ Tư, ngày 02/12/2026');

      const targetShift = todayShifts[0];
      const checkInBtn = screen.getByTestId(`btn-checkin-${targetShift.id}`);
      expect(checkInBtn).toBeInTheDocument();

      const checkInRes = shiftService.checkIn(targetShift.id, 'Trực 01:00 ICT');
      expect(checkInRes.success).toBe(true);
      expect(checkInRes.assignment.status).toBe('ON_DUTY');
    });

    it('aligns Monday 01:00 ICT week boundary (2026-12-06T18:00:00Z -> Mon 2026-12-07 ICT)', () => {
      // Sunday 2026-12-06 18:00 UTC === Monday 2026-12-07 01:00 ICT
      vi.setSystemTime(new Date('2026-12-06T18:00:00.000Z'));

      const ictToday = formatVietnamIsoDate();
      expect(ictToday).toBe('2026-12-07');

      const roster = shiftService.getRoster();
      expect(roster[0].date).toBe('2026-12-07');
      expect(roster[roster.length - 1].date).toBe('2026-12-13');
      expect(roster.every(s => s.status === 'SCHEDULED')).toBe(true);

      const mondayShifts = shiftService.getShiftsForDate(ictToday);
      expect(mondayShifts).toHaveLength(3);

      render(<ShiftRosterView currentUserRole="ADMIN" currentUserId={1} />);
      expect(screen.getByTestId('date-display-label')).toHaveTextContent('Thứ Hai, ngày 07/12/2026');
      expect(screen.getByTestId(`btn-checkin-${mondayShifts[0].id}`)).toBeInTheDocument();

      // Navigate prev/next day across week boundary without UTC-midnight drift
      fireEvent.click(screen.getByTestId('btn-prev-day'));
      expect(screen.getByTestId('date-display-label')).toHaveTextContent('Chủ Nhật, ngày 06/12/2026');
      fireEvent.click(screen.getByTestId('btn-next-day'));
      expect(screen.getByTestId('date-display-label')).toHaveTextContent('Thứ Hai, ngày 07/12/2026');
    });
  });
});
