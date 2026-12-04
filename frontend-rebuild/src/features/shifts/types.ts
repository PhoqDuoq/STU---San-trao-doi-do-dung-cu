export type ShiftSlotKey = 'MORNING' | 'AFTERNOON' | 'EVENING';
export type ShiftStatus = 'SCHEDULED' | 'ON_DUTY' | 'COMPLETED' | 'MISSED';
export type StaffRole = 'ADMIN' | 'MODERATOR';

export interface ShiftSlot {
  key: ShiftSlotKey;
  name: string;
  startTime: string; // '08:00'
  endTime: string;   // '12:00'
  description: string;
}

export interface ShiftAssignment {
  id: string;
  date: string; // 'YYYY-MM-DD'
  slotKey: ShiftSlotKey;
  slotName: string;
  startTime: string;
  endTime: string;
  staffId: number;
  staffName: string;
  staffEmail: string;
  staffRole: StaffRole;
  status: ShiftStatus;
  checkInTime: string | null; // ISO
  checkOutTime: string | null; // ISO
  dutyNotes: string | null;
  handoverNotes: string | null;
}

export interface AttendanceRecord {
  id: string;
  shiftId: string;
  date: string;
  slotKey: ShiftSlotKey;
  slotName: string;
  staffId: number;
  staffName: string;
  staffRole: StaffRole;
  checkInTime: string; // ISO
  checkOutTime: string | null; // ISO
  durationMinutes: number | null;
  status: 'ON_DUTY' | 'COMPLETED';
  dutyNotes: string;
  handoverNotes: string | null;
  createdAt: string;
}

export interface ShiftFilter {
  date?: string;
  staffId?: number;
  role?: StaffRole;
}

export interface ShiftService {
  getRoster(startDate?: string, endDate?: string): ShiftAssignment[];
  getShiftsForDate(date: string): ShiftAssignment[];
  checkIn(shiftId: string, dutyNotes?: string): { success: boolean; assignment: ShiftAssignment; attendance: AttendanceRecord };
  checkOut(shiftId: string, handoverNotes?: string): { success: boolean; assignment: ShiftAssignment; attendance: AttendanceRecord };
  getAttendanceHistory(filter?: ShiftFilter): AttendanceRecord[];
  assignShift(assignment: Omit<ShiftAssignment, 'id' | 'status' | 'checkInTime' | 'checkOutTime' | 'dutyNotes' | 'handoverNotes'>): ShiftAssignment;
  getActiveDutyForStaff(staffId: number): ShiftAssignment | null;
  resetRosterToSeed(): void;
}
