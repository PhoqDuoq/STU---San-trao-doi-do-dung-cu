import type { ShiftAssignment } from './types';

/**
 * Vietnam is UTC+7 (Asia/Ho_Chi_Minh) throughout the year without daylight saving time.
 */
const VIETNAM_UTC_OFFSET_HOURS = 7;
const VIETNAM_UTC_OFFSET_MS = VIETNAM_UTC_OFFSET_HOURS * 3_600_000;

/**
 * Formats an instant as a Vietnam (UTC+7, Asia/Ho_Chi_Minh) calendar date ('YYYY-MM-DD')
 * using pure UTC math so the result is invariant to process.env.TZ.
 */
export function formatVietnamIsoDate(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + VIETNAM_UTC_OFFSET_MS);
  const pad = (num: number) => String(num).padStart(2, '0');
  const y = shifted.getUTCFullYear();
  const m = pad(shifted.getUTCMonth() + 1);
  const d = pad(shifted.getUTCDate());
  return `${y}-${m}-${d}`;
}

/**
 * Adds deltaDays calendar days to a 'YYYY-MM-DD' date string using pure Date.UTC math.
 */
export function addDaysToIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(target.getUTCDate())}`;
}

/**
 * Returns the day of week (0 = Sunday .. 6 = Saturday) for a 'YYYY-MM-DD' date string
 * using pure Date.UTC math, invariant to process.env.TZ.
 */
export function getVietnamDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Formats a Date or ISO string in Vietnam timezone (UTC+7) as 'HH:mm (DD/MM/YYYY)'
 * or 'HH:mm (DD/MM)' when includeYear is false. Returns '--' for invalid dates.
 */
export function formatVietnamTimeDate(
  input: Date | string,
  options?: { includeYear?: boolean }
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return '--';
  }
  const shifted = new Date(date.getTime() + VIETNAM_UTC_OFFSET_MS);
  const pad = (num: number) => String(num).padStart(2, '0');
  const hh = pad(shifted.getUTCHours());
  const mm = pad(shifted.getUTCMinutes());
  const dd = pad(shifted.getUTCDate());
  const mo = pad(shifted.getUTCMonth() + 1);
  const yyyy = shifted.getUTCFullYear();
  const includeYear = options?.includeYear ?? true;
  return includeYear ? `${hh}:${mm} (${dd}/${mo}/${yyyy})` : `${hh}:${mm} (${dd}/${mo})`;
}

/**
 * Converts a date string (YYYY-MM-DD) and time string (HH:mm) in Vietnam timezone (UTC+7)
 * into a Date object representing the exact instant in UTC.
 */
export function parseVietnamDateTimeToUtc(dateStr: string, timeStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, min] = timeStr.split(':').map(Number);
  // Subtracting Vietnam offset (7 hours) to determine UTC instant
  return new Date(Date.UTC(year, month - 1, day, hour - VIETNAM_UTC_OFFSET_HOURS, min, 0));
}

/**
 * Formats a Date object as UTC compact format: YYYYMMDDTHHmmssZ
 */
export function formatUtcIsoCompact(date: Date): string {
  const pad = (num: number) => String(num).padStart(2, '0');
  const y = date.getUTCFullYear();
  const m = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const mm = pad(date.getUTCMinutes());
  const ss = pad(date.getUTCSeconds());
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

/**
 * Generates an OAuth2-free Google Calendar event creation URL for the assigned duty shift.
 * Accounting for Vietnam UTC+7 timezone conversion to UTC timestamps.
 */
export function buildGoogleCalendarUrl(shift: ShiftAssignment): string {
  const startUtc = parseVietnamDateTimeToUtc(shift.date, shift.startTime);
  const endUtc = parseVietnamDateTimeToUtc(shift.date, shift.endTime);

  const startUtcStr = formatUtcIsoCompact(startUtc);
  const endUtcStr = formatUtcIsoCompact(endUtc);

  const title = `[STU] Ca trực: ${shift.slotName} - ${shift.staffName}`;
  const details = [
    `Lịch trực STU Marketplace`,
    `- Ca trực: ${shift.slotName} (${shift.startTime} - ${shift.endTime})`,
    `- Ngày trực: ${shift.date}`,
    `- Nhân sự trực: ${shift.staffName} (${shift.staffEmail})`,
    `- Vai trò: ${shift.staffRole}`,
    `- Trạng thái: ${shift.status}`,
    shift.dutyNotes ? `- Ghi chú ban đầu: ${shift.dutyNotes}` : null,
    shift.handoverNotes ? `- Ghi chú bàn giao: ${shift.handoverNotes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const location = 'STU Campus / Online Moderation';
  const ctz = 'Asia/Ho_Chi_Minh';

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startUtcStr}/${endUtcStr}`,
    details,
    location,
    ctz,
  });

  return `https://calendar.google.com/calendar/render?${params.toString().replace(/\+/g, '%20')}`;
}

/**
 * Escapes characters for iCalendar (RFC 5545 §3.3.11) text property values.
 * Backslashes, semicolons, commas, and newlines must be escaped.
 */
export function escapeIcsText(str: string): string {
  if (!str) return '';
  return str
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Generates RFC 5545 standard iCalendar (.ics) content for the assigned shift.
 */
export function generateIcsCalendar(shift: ShiftAssignment): string {
  const startUtc = parseVietnamDateTimeToUtc(shift.date, shift.startTime);
  const endUtc = parseVietnamDateTimeToUtc(shift.date, shift.endTime);

  const startUtcStr = formatUtcIsoCompact(startUtc);
  const endUtcStr = formatUtcIsoCompact(endUtc);
  const nowUtcStr = formatUtcIsoCompact(new Date());

  const uid = `shift-${shift.id}-${startUtcStr}@stu.edu.vn`;
  const summary = escapeIcsText(`[STU] Ca trực: ${shift.slotName} - ${shift.staffName}`);
  const descriptionRaw = [
    `Ca trực ${shift.slotName} (${shift.startTime} - ${shift.endTime})`,
    `Nhân sự: ${shift.staffName} (${shift.staffEmail})`,
    `Vai trò: ${shift.staffRole}`,
  ].join('\n');
  const description = escapeIcsText(descriptionRaw);
  const location = escapeIcsText('STU Campus / Online Moderation');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//STU//Duty Shift Roster//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowUtcStr}`,
    `DTSTART:${startUtcStr}`,
    `DTEND:${endUtcStr}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${location}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n') + '\r\n';
}

/**
 * Triggers a browser download of the .ics calendar file for the assigned shift.
 * Filename format: shift-<date>-<slotKey>.ics
 */
export function downloadIcsFile(shift: ShiftAssignment): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const icsContent = generateIcsCalendar(shift);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const filename = `shift-${shift.date}-${shift.slotKey}.ics`;

  if (typeof window.URL !== 'undefined' && typeof window.URL.createObjectURL === 'function') {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}
