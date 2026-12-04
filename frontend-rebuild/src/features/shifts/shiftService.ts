import type {
  ShiftSlotKey,
  ShiftSlot,
  ShiftAssignment,
  AttendanceRecord,
  StaffRole,
  ShiftFilter,
  ShiftService,
} from './types';
import {
  addDaysToIsoDate,
  formatVietnamIsoDate,
  getVietnamDayOfWeek,
} from './calendarUtils';

export const STORAGE_KEY_ROSTER = 'stu_duty_roster';
export const STORAGE_KEY_ATTENDANCE = 'stu_duty_attendance';

export const SHIFT_SLOTS: Record<ShiftSlotKey, ShiftSlot> = {
  MORNING: {
    key: 'MORNING',
    name: 'Ca sáng',
    startTime: '08:00',
    endTime: '12:00',
    description: 'Trực ca sáng: Giám sát tin đăng mới, duyệt bài và hỗ trợ thành viên',
  },
  AFTERNOON: {
    key: 'AFTERNOON',
    name: 'Ca chiều',
    startTime: '13:00',
    endTime: '17:00',
    description: 'Trực ca chiều: Xử lý khiếu nại, xác minh thẻ sinh viên và giao dịch',
  },
  EVENING: {
    key: 'EVENING',
    name: 'Ca tối',
    startTime: '18:00',
    endTime: '22:00',
    description: 'Trực ca tối: Kiểm duyệt tự động, xử lý báo cáo khẩn cấp và bảo vệ hệ thống',
  },
};

export const STAFF_PRESETS: Array<{
  staffId: number;
  staffName: string;
  staffEmail: string;
  staffRole: StaffRole;
}> = [
  {
    staffId: 1,
    staffName: 'Admin STU',
    staffEmail: 'admin@stu.edu.vn',
    staffRole: 'ADMIN',
  },
  {
    staffId: 2,
    staffName: 'Nguyễn Thị Lan',
    staffEmail: 'mod.lan@stu.edu.vn',
    staffRole: 'MODERATOR',
  },
  {
    staffId: 3,
    staffName: 'Trần Văn Nam',
    staffEmail: 'mod.nam@stu.edu.vn',
    staffRole: 'MODERATOR',
  },
];

const SLOT_ORDER: ShiftSlotKey[] = ['MORNING', 'AFTERNOON', 'EVENING'];

export function generateSeedData(): {
  roster: ShiftAssignment[];
  attendance: AttendanceRecord[];
} {
  const roster: ShiftAssignment[] = [];
  const attendance: AttendanceRecord[] = [];

  const todayStr = formatVietnamIsoDate(new Date());
  const dayOfWeek = getVietnamDayOfWeek(todayStr); // 0 is Sun, 1 is Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayStr = addDaysToIsoDate(todayStr, diffToMonday);

  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    const dateStr = addDaysToIsoDate(mondayStr, dayIdx);
    const isPast = dateStr < todayStr;
    const regularStaff = [STAFF_PRESETS[0], STAFF_PRESETS[1]];

    SLOT_ORDER.forEach((slotKey, slotIdx) => {
      const slot = SHIFT_SLOTS[slotKey];
      const staff = regularStaff[(dayIdx * 3 + slotIdx) % regularStaff.length];
      const shiftId = `shift-${dateStr}-${slotKey.toLowerCase()}`;

      if (isPast) {
        const checkInIso = `${dateStr}T${slot.startTime}:00+07:00`;
        const checkOutIso = `${dateStr}T${slot.endTime}:00+07:00`;

        roster.push({
          id: shiftId,
          date: dateStr,
          slotKey,
          slotName: slot.name,
          startTime: slot.startTime,
          endTime: slot.endTime,
          staffId: staff.staffId,
          staffName: staff.staffName,
          staffEmail: staff.staffEmail,
          staffRole: staff.staffRole,
          status: 'COMPLETED',
          checkInTime: checkInIso,
          checkOutTime: checkOutIso,
          dutyNotes: 'Vào ca đúng giờ, kiểm duyệt tin đăng ổn định.',
          handoverNotes: 'Bàn giao ca hoàn tất, không có sự cố tồn đọng.',
        });

        attendance.push({
          id: `att-${shiftId}`,
          shiftId,
          date: dateStr,
          slotKey,
          slotName: slot.name,
          staffId: staff.staffId,
          staffName: staff.staffName,
          staffRole: staff.staffRole,
          checkInTime: checkInIso,
          checkOutTime: checkOutIso,
          durationMinutes: 240,
          status: 'COMPLETED',
          dutyNotes: 'Vào ca đúng giờ, kiểm duyệt tin đăng ổn định.',
          handoverNotes: 'Bàn giao ca hoàn tất, không có sự cố tồn đọng.',
          createdAt: checkInIso,
        });
      } else {
        roster.push({
          id: shiftId,
          date: dateStr,
          slotKey,
          slotName: slot.name,
          startTime: slot.startTime,
          endTime: slot.endTime,
          staffId: staff.staffId,
          staffName: staff.staffName,
          staffEmail: staff.staffEmail,
          staffRole: staff.staffRole,
          status: 'SCHEDULED',
          checkInTime: null,
          checkOutTime: null,
          dutyNotes: null,
          handoverNotes: null,
        });
      }
    });
  }

  return { roster, attendance };
}

class ShiftServiceImpl implements ShiftService {
  private ensureInitialized(): { roster: ShiftAssignment[]; attendance: AttendanceRecord[] } {
    if (typeof window === 'undefined' || !window.localStorage) {
      return generateSeedData();
    }

    const rosterRaw = localStorage.getItem(STORAGE_KEY_ROSTER);
    const attendanceRaw = localStorage.getItem(STORAGE_KEY_ATTENDANCE);

    if (!rosterRaw) {
      const seed = generateSeedData();
      localStorage.setItem(STORAGE_KEY_ROSTER, JSON.stringify(seed.roster));
      localStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify(seed.attendance));
      return seed;
    }

    try {
      const roster: ShiftAssignment[] = JSON.parse(rosterRaw);
      const attendance: AttendanceRecord[] = attendanceRaw ? JSON.parse(attendanceRaw) : [];

      if (!Array.isArray(roster) || !Array.isArray(attendance)) {
        const seed = generateSeedData();
        localStorage.setItem(STORAGE_KEY_ROSTER, JSON.stringify(seed.roster));
        localStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify(seed.attendance));
        return seed;
      }

      return { roster, attendance };
    } catch {
      const seed = generateSeedData();
      localStorage.setItem(STORAGE_KEY_ROSTER, JSON.stringify(seed.roster));
      localStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify(seed.attendance));
      return seed;
    }
  }

  private saveRoster(roster: ShiftAssignment[]): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(STORAGE_KEY_ROSTER, JSON.stringify(roster));
      window.dispatchEvent(new CustomEvent('stu:shift-updated'));
    }
  }

  private saveAttendance(attendance: AttendanceRecord[]): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify(attendance));
      window.dispatchEvent(new CustomEvent('stu:shift-updated'));
    }
  }

  public resetRosterToSeed(): void {
    const seed = generateSeedData();
    this.saveRoster(seed.roster);
    this.saveAttendance(seed.attendance);
  }

  public getRoster(startDate?: string, endDate?: string): ShiftAssignment[] {
    const { roster } = this.ensureInitialized();
    let result = [...roster];

    if (startDate) {
      result = result.filter(s => s.date >= startDate);
    }
    if (endDate) {
      result = result.filter(s => s.date <= endDate);
    }

    return result.sort((a, b) => {
      if (a.date !== b.date) {
        return a.date.localeCompare(b.date);
      }
      return SLOT_ORDER.indexOf(a.slotKey) - SLOT_ORDER.indexOf(b.slotKey);
    });
  }

  public getShiftsForDate(date: string): ShiftAssignment[] {
    const { roster } = this.ensureInitialized();
    return roster
      .filter(s => s.date === date)
      .sort((a, b) => SLOT_ORDER.indexOf(a.slotKey) - SLOT_ORDER.indexOf(b.slotKey));
  }

  public checkIn(
    shiftId: string,
    dutyNotes?: string
  ): { success: boolean; assignment: ShiftAssignment; attendance: AttendanceRecord } {
    const { roster, attendance } = this.ensureInitialized();
    const shiftIndex = roster.findIndex(s => s.id === shiftId);

    if (shiftIndex === -1) {
      throw new Error(`Không tìm thấy ca trực với mã: ${shiftId}`);
    }

    const currentShift = roster[shiftIndex];
    const existingAtt = attendance.find(a => a.shiftId === shiftId);

    // State machine guard: Duplicate check-in rejected if already ON_DUTY or COMPLETED
    if (currentShift.status === 'ON_DUTY' || currentShift.status === 'COMPLETED') {
      const fallbackAttendance: AttendanceRecord = existingAtt || {
        id: `att-${currentShift.id}`,
        shiftId: currentShift.id,
        date: currentShift.date,
        slotKey: currentShift.slotKey,
        slotName: currentShift.slotName,
        staffId: currentShift.staffId,
        staffName: currentShift.staffName,
        staffRole: currentShift.staffRole,
        checkInTime: currentShift.checkInTime || new Date().toISOString(),
        checkOutTime: currentShift.checkOutTime || null,
        durationMinutes: null,
        status: currentShift.status === 'COMPLETED' ? 'COMPLETED' : 'ON_DUTY',
        dutyNotes: currentShift.dutyNotes || '',
        handoverNotes: currentShift.handoverNotes || null,
        createdAt: currentShift.checkInTime || new Date().toISOString(),
      };
      return {
        success: false,
        assignment: currentShift,
        attendance: fallbackAttendance,
      };
    }

    const nowIso = new Date().toISOString();

    const updatedAssignment: ShiftAssignment = {
      ...currentShift,
      status: 'ON_DUTY',
      checkInTime: nowIso,
      dutyNotes: dutyNotes !== undefined ? dutyNotes : currentShift.dutyNotes,
    };

    roster[shiftIndex] = updatedAssignment;
    this.saveRoster(roster);

    // Update or create AttendanceRecord
    const existingAttIndex = attendance.findIndex(a => a.shiftId === shiftId);
    let attendanceRecord: AttendanceRecord;

    if (existingAttIndex >= 0) {
      attendanceRecord = {
        ...attendance[existingAttIndex],
        checkInTime: nowIso,
        status: 'ON_DUTY',
        dutyNotes: updatedAssignment.dutyNotes || '',
      };
      attendance[existingAttIndex] = attendanceRecord;
    } else {
      attendanceRecord = {
        id: `att-${currentShift.id}`,
        shiftId: currentShift.id,
        date: currentShift.date,
        slotKey: currentShift.slotKey,
        slotName: currentShift.slotName,
        staffId: currentShift.staffId,
        staffName: currentShift.staffName,
        staffRole: currentShift.staffRole,
        checkInTime: nowIso,
        checkOutTime: null,
        durationMinutes: null,
        status: 'ON_DUTY',
        dutyNotes: updatedAssignment.dutyNotes || '',
        handoverNotes: null,
        createdAt: nowIso,
      };
      attendance.unshift(attendanceRecord);
    }

    this.saveAttendance(attendance);

    return {
      success: true,
      assignment: updatedAssignment,
      attendance: attendanceRecord,
    };
  }

  public checkOut(
    shiftId: string,
    handoverNotes?: string
  ): { success: boolean; assignment: ShiftAssignment; attendance: AttendanceRecord } {
    const { roster, attendance } = this.ensureInitialized();
    const shiftIndex = roster.findIndex(s => s.id === shiftId);

    if (shiftIndex === -1) {
      throw new Error(`Không tìm thấy ca trực với mã: ${shiftId}`);
    }

    const currentShift = roster[shiftIndex];
    const existingAtt = attendance.find(a => a.shiftId === shiftId);

    // State machine guard: Must be ON_DUTY to check out (cannot check out if still SCHEDULED or already COMPLETED)
    if (currentShift.status !== 'ON_DUTY') {
      const fallbackAttendance: AttendanceRecord = existingAtt || {
        id: `att-${currentShift.id}`,
        shiftId: currentShift.id,
        date: currentShift.date,
        slotKey: currentShift.slotKey,
        slotName: currentShift.slotName,
        staffId: currentShift.staffId,
        staffName: currentShift.staffName,
        staffRole: currentShift.staffRole,
        checkInTime: currentShift.checkInTime || new Date().toISOString(),
        checkOutTime: currentShift.checkOutTime || null,
        durationMinutes: null,
        status: currentShift.status === 'COMPLETED' ? 'COMPLETED' : 'ON_DUTY',
        dutyNotes: currentShift.dutyNotes || '',
        handoverNotes: currentShift.handoverNotes || null,
        createdAt: currentShift.checkInTime || new Date().toISOString(),
      };
      return {
        success: false,
        assignment: currentShift,
        attendance: fallbackAttendance,
      };
    }

    const nowIso = new Date().toISOString();

    // Duration calculation: difference in minutes, minimum 1 minute
    let durationMinutes = 1;
    if (currentShift.checkInTime) {
      const checkInMs = new Date(currentShift.checkInTime).getTime();
      const checkOutMs = new Date(nowIso).getTime();
      const diffMins = Math.round((checkOutMs - checkInMs) / 60000);
      durationMinutes = Math.max(1, diffMins);
    }

    const updatedAssignment: ShiftAssignment = {
      ...currentShift,
      status: 'COMPLETED',
      checkOutTime: nowIso,
      handoverNotes: handoverNotes !== undefined ? handoverNotes : currentShift.handoverNotes,
    };

    roster[shiftIndex] = updatedAssignment;
    this.saveRoster(roster);

    // Update AttendanceRecord
    const existingAttIndex = attendance.findIndex(a => a.shiftId === shiftId);
    let attendanceRecord: AttendanceRecord;

    if (existingAttIndex >= 0) {
      attendanceRecord = {
        ...attendance[existingAttIndex],
        checkOutTime: nowIso,
        durationMinutes,
        status: 'COMPLETED',
        handoverNotes: updatedAssignment.handoverNotes || null,
      };
      attendance[existingAttIndex] = attendanceRecord;
    } else {
      attendanceRecord = {
        id: `att-${currentShift.id}`,
        shiftId: currentShift.id,
        date: currentShift.date,
        slotKey: currentShift.slotKey,
        slotName: currentShift.slotName,
        staffId: currentShift.staffId,
        staffName: currentShift.staffName,
        staffRole: currentShift.staffRole,
        checkInTime: currentShift.checkInTime || nowIso,
        checkOutTime: nowIso,
        durationMinutes,
        status: 'COMPLETED',
        dutyNotes: currentShift.dutyNotes || '',
        handoverNotes: updatedAssignment.handoverNotes || null,
        createdAt: nowIso,
      };
      attendance.unshift(attendanceRecord);
    }

    this.saveAttendance(attendance);

    return {
      success: true,
      assignment: updatedAssignment,
      attendance: attendanceRecord,
    };
  }

  public getAttendanceHistory(filter?: ShiftFilter): AttendanceRecord[] {
    const { attendance } = this.ensureInitialized();
    let records = [...attendance];

    if (filter?.date) {
      records = records.filter(r => r.date === filter.date);
    }
    if (filter?.staffId !== undefined) {
      records = records.filter(r => r.staffId === filter.staffId);
    }
    if (filter?.role) {
      records = records.filter(r => r.staffRole === filter.role);
    }

    return records.sort((a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime());
  }

  public assignShift(
    data: Omit<ShiftAssignment, 'id' | 'status' | 'checkInTime' | 'checkOutTime' | 'dutyNotes' | 'handoverNotes'>
  ): ShiftAssignment {
    const { roster } = this.ensureInitialized();
    const existingIndex = roster.findIndex(s => s.date === data.date && s.slotKey === data.slotKey);

    const slot = SHIFT_SLOTS[data.slotKey];
    let result: ShiftAssignment;

    if (existingIndex >= 0) {
      const existing = roster[existingIndex];
      result = {
        ...existing,
        slotName: data.slotName || slot.name,
        startTime: data.startTime || slot.startTime,
        endTime: data.endTime || slot.endTime,
        staffId: data.staffId,
        staffName: data.staffName,
        staffEmail: data.staffEmail,
        staffRole: data.staffRole,
      };
      roster[existingIndex] = result;
    } else {
      result = {
        id: `shift-${data.date}-${data.slotKey.toLowerCase()}`,
        date: data.date,
        slotKey: data.slotKey,
        slotName: data.slotName || slot.name,
        startTime: data.startTime || slot.startTime,
        endTime: data.endTime || slot.endTime,
        staffId: data.staffId,
        staffName: data.staffName,
        staffEmail: data.staffEmail,
        staffRole: data.staffRole,
        status: 'SCHEDULED',
        checkInTime: null,
        checkOutTime: null,
        dutyNotes: null,
        handoverNotes: null,
      };
      roster.push(result);
    }

    this.saveRoster(roster);
    return result;
  }

  public getActiveDutyForStaff(staffId: number): ShiftAssignment | null {
    const { roster } = this.ensureInitialized();
    return roster.find(s => s.staffId === staffId && s.status === 'ON_DUTY') || null;
  }
}

export const shiftService = new ShiftServiceImpl();
