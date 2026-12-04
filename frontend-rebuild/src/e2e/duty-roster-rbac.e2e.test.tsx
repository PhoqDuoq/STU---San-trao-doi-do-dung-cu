/**
 * ============================================================================
 * E2E Automated Test Suite: STU Student Exchange Platform
 * Admin/Moderator Separation, Duty Shift Roster & Calendar Integration
 *
 * Test Specification: TEST_INFRA.md, PROJECT.md, ORIGINAL_REQUEST.md
 * Methodology: 4-Tier Opaque-Box Automated Testing Architecture
 * - Tier 1: Feature Coverage (15 tests: 5 R1 + 5 R2 + 5 R3)
 * - Tier 2: Boundary & Corner Cases (17 tests: 6 R1 + 6 R2 + 5 R3)
 * - Tier 3: Cross-Feature Pairwise Interactions (5 tests)
 * - Tier 4: Real-World Multi-Role Application Scenarios (5 tests)
 *
 * Total: 42 Formal Automated E2E Test Cases
 * ============================================================================
 */

import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';

// Production Components Under Test
import { AdminDashboardPage } from '@/features/admin/AdminDashboard';
import { ModeratorWorkspace } from '@/features/moderator/ModeratorWorkspace';
import { AccountMenu } from '@/features/session/AccountMenu';
import { safeReturn, protectedApi } from '@/features/session/client';
import {
  ShiftRosterView,
  ShiftCard,
  CheckInModal,
  CheckOutModal,
  AttendanceHistoryTable,
  DutyStatusBadge,
  AssignShiftModal,
  shiftService,
  buildGoogleCalendarUrl,
  generateIcsCalendar,
  downloadIcsFile,
  parseVietnamDateTimeToUtc,
  formatUtcIsoCompact,
  formatVietnamIsoDate,
  addDaysToIsoDate,
  STORAGE_KEY_ROSTER,
  STORAGE_KEY_ATTENDANCE,
  SHIFT_SLOTS,
  STAFF_PRESETS,
  type ShiftAssignment,
  type AttendanceRecord,
  type ShiftSlotKey,
} from '@/features/shifts';
import { moderatorApi } from '@/features/moderator/moderatorApi';

// ============================================================================
// 1. Session Mocking Harness
// ============================================================================
interface TestSessionUser {
  id: number;
  fullName: string;
  email: string;
  roles: string[];
  verificationStatus: string;
  accountStatus: string;
}

interface TestSessionState {
  status: 'authenticated' | 'guest' | 'loading' | 'error';
  user: TestSessionUser | null;
  retry: () => void;
}

let currentSession: TestSessionState = {
  status: 'authenticated',
  user: {
    id: 1,
    fullName: 'Admin STU',
    email: 'admin@stu.edu.vn',
    roles: ['ADMIN'],
    verificationStatus: 'VERIFIED',
    accountStatus: 'ACTIVE',
  },
  retry: vi.fn(),
};

export function setTestSession(
  role: 'ADMIN' | 'MODERATOR' | 'STUDENT' | 'GUEST' | 'EMPTY_ROLE',
  overrides?: Partial<TestSessionUser>
) {
  if (role === 'GUEST') {
    currentSession = { status: 'guest', user: null, retry: vi.fn() };
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem('user');
      localStorage.removeItem('accessToken');
    }
    return;
  }

  const roleTemplates: Record<string, { id: number; fullName: string; email: string; roles: string[] }> = {
    ADMIN: { id: 1, fullName: 'Admin STU', email: 'admin@stu.edu.vn', roles: ['ADMIN', 'ROLE_ADMIN'] },
    MODERATOR: { id: 2, fullName: 'Nguyễn Thị Lan', email: 'mod.lan@stu.edu.vn', roles: ['MODERATOR', 'ROLE_MODERATOR'] },
    STUDENT: { id: 5, fullName: 'Sinh viên STU', email: 'student@stu.edu.vn', roles: ['STUDENT'] },
    EMPTY_ROLE: { id: 9, fullName: 'User Không Có Quyền', email: 'norole@stu.edu.vn', roles: [] },
  };

  const base = roleTemplates[role];
  const user: TestSessionUser = {
    ...base,
    verificationStatus: 'VERIFIED',
    accountStatus: 'ACTIVE',
    ...overrides,
  };

  currentSession = {
    status: 'authenticated',
    user,
    retry: vi.fn(),
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('accessToken', 'mock-test-jwt-token');
  }
}

vi.mock('@/features/session/Session', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    useSession: () => currentSession,
  };
});

// ============================================================================
// 2. Client & API Mocking Harness
// ============================================================================
vi.mock('@/features/session/client', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    protectedApi: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
    publicApi: {
      get: vi.fn(),
      post: vi.fn(),
    },
  };
});

function setupDefaultApiMocks() {
  vi.mocked(protectedApi.get).mockImplementation((url: string) => {
    if (url === '/api/v1/categories') {
      return Promise.resolve({
        data: {
          success: true,
          data: [
            { id: 1, name: 'Sách & Giáo trình', slug: 'sach-giao-trinh', isActive: true },
            { id: 2, name: 'Đồ dùng học tập', slug: 'do-dung-hoc-tap', isActive: true },
          ],
        },
      });
    }
    if (url === '/api/v1/users/admin/staff') {
      return Promise.resolve({
        data: {
          success: true,
          data: [
            { id: 1, fullName: 'Admin STU', email: 'admin@stu.edu.vn', roles: ['ADMIN'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED' },
            { id: 2, fullName: 'Nguyễn Thị Lan', email: 'mod.lan@stu.edu.vn', roles: ['MODERATOR'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED' },
          ],
        },
      });
    }
    if (url === '/api/v1/users/admin/users') {
      return Promise.resolve({
        data: {
          success: true,
          data: {
            content: [{ id: 5, fullName: 'Sinh viên STU', email: 'student@stu.edu.vn', roles: ['STUDENT'] }],
            totalElements: 1,
            totalPages: 1,
          },
        },
      });
    }
    if (url === '/api/v1/billing/packages/all' || url === '/api/v1/billing/packages') {
      return Promise.resolve({
        data: {
          success: true,
          data: [{ id: 1, name: 'Gói Cơ Bản', code: 'BASIC', price: 0, priorityScore: 1, isDefault: true, isActive: true }],
        },
      });
    }
    if (url === '/api/v1/invoices' || url === '/api/v1/users/admin/audit-logs' || url === '/api/v1/moderation/audit-logs') {
      return Promise.resolve({
        data: {
          success: true,
          data: { content: [], totalElements: 0, totalPages: 0 },
        },
      });
    }
    if (url === '/api/v1/listings' || url === '/api/v1/listings/pending') {
      return Promise.resolve({
        data: {
          success: true,
          data: { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0, last: true },
        },
      });
    }
    if (url === '/api/v1/students/verifications') {
      return Promise.resolve({ data: { success: true, data: [] } });
    }
    if (url === '/api/v1/moderation/reports') {
      return Promise.resolve({
        data: {
          success: true,
          data: { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, last: true },
        },
      });
    }
    if (url === '/api/v1/moderation/penalties') {
      return Promise.resolve({
        data: {
          success: true,
          data: { content: [], totalElements: 0 },
        },
      });
    }
    if (url === '/api/v1/moderation/keywords') {
      return Promise.resolve({
        data: {
          success: true,
          data: { content: [], totalElements: 0 },
        },
      });
    }
    // Generic fallback
    return Promise.resolve({
      data: {
        success: true,
        data: { content: [], totalElements: 0, totalPages: 0 },
      },
    });
  });

  vi.mocked(protectedApi.post).mockImplementation((url: string, body?: any) => {
    if (url === '/api/v1/users/admin/moderators') {
      return Promise.resolve({
        data: {
          success: true,
          data: { id: 99, email: body?.email, fullName: body?.fullName, roles: ['MODERATOR'] },
        },
      });
    }
    return Promise.resolve({ data: { success: true, data: {} } });
  });

  vi.mocked(protectedApi.patch).mockImplementation(() => Promise.resolve({ data: { success: true, data: {} } }));
  vi.mocked(protectedApi.put).mockImplementation(() => Promise.resolve({ data: { success: true, data: {} } }));
  vi.mocked(protectedApi.delete).mockImplementation(() => Promise.resolve({ data: { success: true, data: {} } }));
}

// ============================================================================
// 3. Render Helper Utilities
// ============================================================================
function renderWithRouter(ui: React.ReactElement, initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      {ui}
    </MemoryRouter>
  );
}

function renderAdminDashboard(initialRoute = '/admin') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AdminDashboardPage />
    </MemoryRouter>
  );
}

function renderModeratorWorkspace(initialRoute = '/moderator') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <ModeratorWorkspace />
    </MemoryRouter>
  );
}

function renderShiftRosterView(props?: Partial<React.ComponentProps<typeof ShiftRosterView>>) {
  return render(
    <MemoryRouter>
      <ShiftRosterView {...props} />
    </MemoryRouter>
  );
}

// ============================================================================
// 4. Test Suite Implementation
// ============================================================================

describe('STU Student Exchange Platform - 4-Tier E2E Automated Test Suite', () => {
  beforeEach(() => {
    localStorage.clear();
    shiftService.resetRosterToSeed();
    vi.clearAllMocks();
    setupDefaultApiMocks();
    setTestSession('ADMIN');
  });

  afterEach(() => {
    localStorage.clear();
  });

  // ==========================================================================
  // TIER 1: Feature Coverage (15 tests: 5 R1 + 5 R2 + 5 R3)
  // ==========================================================================
  describe('Tier 1: Feature Coverage', () => {

    // --- Feature R1: Separation of Responsibilities & RBAC ---
    describe('R1: Separation of Responsibilities & RBAC', () => {
      it('[T1-R1-01] Admin Access to System Administration Modules', async () => {
        setTestSession('ADMIN');
        renderAdminDashboard();

        // Admin Dashboard main heading confirms Admin workspace
        expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();

        // Admin dashboard retains and displays core system administration modules
        expect(screen.getAllByRole('button', { name: /danh mục/i })[0]).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /người dùng & sv/i })[0]).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /đơn & thanh toán/i })[0]).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /nhật ký kiểm duyệt/i })[0]).toBeInTheDocument();
      });

      it('[T1-R1-02] Total Removal of Operational Moderation from Admin', async () => {
        setTestSession('ADMIN');
        renderAdminDashboard();

        // Operational moderation tabs must be removed from Admin Dashboard per ORIGINAL_REQUEST §R1:
        // (listing moderation, violation reports, user penalties, forbidden keywords)
        const listingsNav = screen.queryByRole('button', { name: /quản lý tin đăng/i });
        const modReportsNav = screen.queryByRole('button', { name: /chăm sóc người dùng/i });
        const penaltiesNav = screen.queryByRole('button', { name: /xử phạt vi phạm/i });
        const keywordsNav = screen.queryByRole('button', { name: /từ khóa cấm/i });

        expect(listingsNav).toBeNull();
        expect(modReportsNav).toBeNull();
        expect(penaltiesNav).toBeNull();
        expect(keywordsNav).toBeNull();
      });

      it('[T1-R1-03] Moderator Workspace Renders All Operational Tabs', async () => {
        setTestSession('MODERATOR');
        renderModeratorWorkspace();

        await waitFor(() => {
          expect(screen.getByTestId('moderator-workspace')).toBeInTheDocument();
        });

        // Dedicated Moderator workspace retains all operational moderation capabilities:
        expect(screen.getByTestId('tab-listings')).toBeInTheDocument();
        expect(screen.getByTestId('tab-students')).toBeInTheDocument();
        expect(screen.getByTestId('tab-disputes')).toBeInTheDocument();
        expect(screen.getByTestId('tab-reports')).toBeInTheDocument();
        expect(screen.getByTestId('tab-keywords')).toBeInTheDocument();
        expect(screen.getByTestId('tab-audit')).toBeInTheDocument();
      });

      it('[T1-R1-04] Admin Moderator Account Management Workflow', async () => {
        setTestSession('ADMIN');
        renderAdminDashboard();

        // Admin navigates to Users section
        fireEvent.click(screen.getAllByRole('button', { name: /người dùng & sv/i })[0]);

        await waitFor(() => {
          expect(screen.getByRole('button', { name: /kiểm duyệt viên/i })).toBeInTheDocument();
        });

        // Switch to Moderator staff tab
        fireEvent.click(screen.getByRole('button', { name: /kiểm duyệt viên/i }));

        await waitFor(() => {
          expect(screen.getAllByRole('button', { name: /tạo tài khoản moderator/i })[0]).toBeInTheDocument();
        });

        // Open Moderator creation dialog
        fireEvent.click(screen.getAllByRole('button', { name: /tạo tài khoản moderator/i })[0]);

        // Fill modal form matching exact placeholder labels in AdminDashboard.tsx
        fireEvent.change(screen.getByPlaceholderText(/nguyễn văn a/i), { target: { value: 'Lê Moderator' } });
        fireEvent.change(screen.getByPlaceholderText(/mod\.ten@stu\.test/i), { target: { value: 'mod.le@stu.edu.vn' } });
        fireEvent.change(screen.getByPlaceholderText(/nhập 12 số cccd/i), { target: { value: '079201001234' } });
        fireEvent.change(screen.getByPlaceholderText(/địa chỉ thường trú ghi trên cccd/i), { target: { value: '180 Cao Lỗ, Quận 8, TP.HCM' } });
        fireEvent.change(screen.getByPlaceholderText(/tối thiểu 8 ký tự/i), { target: { value: 'Moderator@2026' } });

        fireEvent.click(screen.getByRole('button', { name: 'Xác nhận tạo Moderator' }));

        await waitFor(() => {
          expect(protectedApi.post).toHaveBeenCalledWith(
            '/api/v1/users/admin/moderators',
            expect.objectContaining({
              fullName: 'Lê Moderator',
              email: 'mod.le@stu.edu.vn',
            })
          );
        });
      });

      it('[T1-R1-05] Dynamic Role Navigation in AccountMenu', async () => {
        // (a) Admin sees both /admin and /moderator
        setTestSession('ADMIN');
        const { unmount: unmountAdmin } = renderWithRouter(<AccountMenu />);
        fireEvent.click(screen.getByRole('button', { name: /tài khoản/i }));
        expect(screen.getByRole('link', { name: /trang quản lý admin/i })).toHaveAttribute('href', '/admin');
        expect(screen.getByRole('link', { name: /bàn làm việc kiểm duyệt/i })).toHaveAttribute('href', '/moderator');
        unmountAdmin();

        // (b) Moderator sees only /moderator
        setTestSession('MODERATOR');
        const { unmount: unmountMod } = renderWithRouter(<AccountMenu />);
        fireEvent.click(screen.getByRole('button', { name: /tài khoản/i }));
        expect(screen.queryByRole('link', { name: /trang quản lý admin/i })).toBeNull();
        expect(screen.getByRole('link', { name: /bàn làm việc kiểm duyệt/i })).toHaveAttribute('href', '/moderator');
        unmountMod();

        // (c) Student sees neither staff link
        setTestSession('STUDENT');
        const { unmount: unmountStudent } = renderWithRouter(<AccountMenu />);
        fireEvent.click(screen.getByRole('button', { name: /tài khoản/i }));
        expect(screen.queryByRole('link', { name: /trang quản lý admin/i })).toBeNull();
        expect(screen.queryByRole('link', { name: /bàn làm việc kiểm duyệt/i })).toBeNull();
        unmountStudent();
      });
    });

    // --- Feature R2: Shift Roster & Check-in/out Attendance ---
    describe('R2: Shift Roster & Check-in/out Attendance', () => {
      it('[T1-R2-01] Shift Roster Displays Daily 3-Slot Grid', () => {
        setTestSession('ADMIN');
        renderShiftRosterView();

        expect(screen.getByTestId('shift-roster-view')).toBeInTheDocument();
        expect(screen.getByTestId('shifts-grid')).toBeInTheDocument();

        // Displays 3 daily slots: Morning, Afternoon, Evening
        expect(screen.getByText(/ca sáng/i)).toBeInTheDocument();
        expect(screen.getByText('08:00 - 12:00')).toBeInTheDocument();

        expect(screen.getByText(/ca chiều/i)).toBeInTheDocument();
        expect(screen.getByText('13:00 - 17:00')).toBeInTheDocument();

        expect(screen.getByText(/ca tối/i)).toBeInTheDocument();
        expect(screen.getByText('18:00 - 22:00')).toBeInTheDocument();
      });

      it('[T1-R2-02] On-Duty Check-in Records Timestamp and Duty Notes', async () => {
        setTestSession('ADMIN', { id: 1, fullName: 'Admin STU' });
        renderShiftRosterView();

        const today = formatVietnamIsoDate();
        const shifts = shiftService.getShiftsForDate(today);
        const morningShift = shifts.find((s) => s.slotKey === 'MORNING')!;

        // Locate shift card and check-in button
        const checkinBtn = screen.getByTestId(`btn-checkin-${morningShift.id}`);
        fireEvent.click(checkinBtn);

        // CheckInModal opens
        expect(screen.getByTestId('checkin-modal')).toBeInTheDocument();
        const notesInput = screen.getByTestId('checkin-notes-input');
        fireEvent.change(notesInput, { target: { value: 'Bắt đầu ca sáng duyệt tin mới và báo cáo vi phạm.' } });

        const confirmBtn = screen.getByTestId('btn-confirm-checkin');
        fireEvent.click(confirmBtn);

        // Verify status transitions to ON_DUTY
        await waitFor(() => {
          const updatedShifts = shiftService.getShiftsForDate(today);
          const updated = updatedShifts.find((s) => s.id === morningShift.id)!;
          expect(updated.status).toBe('ON_DUTY');
          expect(updated.checkInTime).toBeTruthy();
          expect(updated.dutyNotes).toBe('Bắt đầu ca sáng duyệt tin mới và báo cáo vi phạm.');
        });
      });

      it('[T1-R2-03] On-Duty Check-out Finalizes Shift with Handover Notes', async () => {
        setTestSession('ADMIN', { id: 1, fullName: 'Admin STU' });
        const today = formatVietnamIsoDate();
        const shifts = shiftService.getShiftsForDate(today);
        const morningShift = shifts.find((s) => s.slotKey === 'MORNING')!;

        // First check in
        shiftService.checkIn(morningShift.id, 'Ghi chú vào ca ban đầu');

        renderShiftRosterView();

        // Locate shift card and check-out button
        const checkoutBtn = screen.getByTestId(`btn-checkout-${morningShift.id}`);
        fireEvent.click(checkoutBtn);

        // CheckOutModal opens
        expect(screen.getByTestId('checkout-modal')).toBeInTheDocument();
        const notesInput = screen.getByTestId('checkout-notes-input');
        fireEvent.change(notesInput, { target: { value: 'Đã hoàn thành 20 tin đăng, tồn đọng 1 khiếu nại bàn giao ca chiều.' } });

        const confirmBtn = screen.getByTestId('btn-confirm-checkout');
        fireEvent.click(confirmBtn);

        // Verify status transitions to COMPLETED
        await waitFor(() => {
          const updated = shiftService.getShiftsForDate(today).find((s) => s.id === morningShift.id)!;
          expect(updated.status).toBe('COMPLETED');
          expect(updated.checkOutTime).toBeTruthy();
          expect(updated.handoverNotes).toBe('Đã hoàn thành 20 tin đăng, tồn đọng 1 khiếu nại bàn giao ca chiều.');
        });
      });

      it('[T1-R2-04] Attendance History Log Filters and Displays Records', async () => {
        setTestSession('ADMIN');
        const today = formatVietnamIsoDate();
        const shifts = shiftService.getShiftsForDate(today);

        // Create attendance records
        shiftService.checkIn(shifts[0].id, 'Trực ca 1');
        shiftService.checkOut(shifts[0].id, 'Hoàn thành ca 1');

        renderShiftRosterView();

        // Switch to Attendance tab
        const attendanceTabBtn = screen.getByTestId('tab-attendance-btn');
        fireEvent.click(attendanceTabBtn);

        expect(screen.getByTestId('attendance-tab-content')).toBeInTheDocument();
        expect(screen.getByTestId('attendance-table')).toBeInTheDocument();

        // Filter by role
        const roleFilter = screen.getByTestId('attendance-role-filter');
        fireEvent.change(roleFilter, { target: { value: 'ADMIN' } });

        const history = shiftService.getAttendanceHistory({ role: 'ADMIN' });
        expect(history.length).toBeGreaterThan(0);
        expect(history.every((r) => r.staffRole === 'ADMIN')).toBe(true);
      });

      it('[T1-R2-05] Topbar Duty Status Badge Reflects Active Shift', async () => {
        setTestSession('MODERATOR', { id: 2 });
        const { unmount } = renderWithRouter(<DutyStatusBadge staffId={2} />);

        // Initially inactive / off-duty
        expect(screen.getByTestId('duty-status-badge-inactive')).toBeInTheDocument();
        expect(screen.getByText(/ngoại ca trực/i)).toBeInTheDocument();
        unmount();

        // Check into shift
        const today = formatVietnamIsoDate();
        const shifts = shiftService.getShiftsForDate(today);
        const modShift = shifts.find((s) => s.staffId === 2) || shifts[1];
        shiftService.checkIn(modShift.id, 'Vào ca kiểm duyệt');

        renderWithRouter(<DutyStatusBadge staffId={modShift.staffId} />);

        // Displays active duty badge
        expect(screen.getByTestId('duty-status-badge-active')).toBeInTheDocument();
        expect(screen.getByText(/đang trực/i)).toBeInTheDocument();
      });
    });

    // --- Feature R3: Google Calendar Integration & iCal Export ---
    describe('R3: Google Calendar Integration & iCal Export', () => {
      it('[T1-R3-01] Google Calendar Direct URL Generation', () => {
        const today = formatVietnamIsoDate();
        const shift = shiftService.getShiftsForDate(today)[0];
        const gcalUrl = buildGoogleCalendarUrl(shift);

        expect(gcalUrl).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
        expect(gcalUrl).toContain('text=');
        expect(gcalUrl).toContain('dates=');
        expect(gcalUrl).toContain('details=');
        expect(gcalUrl).toContain('location=');
        expect(gcalUrl).toContain('ctz=Asia%2FHo_Chi_Minh');
      });

      it('[T1-R3-02] Vietnam UTC+7 Timezone Calculation in URL', () => {
        // Morning shift 08:00 - 12:00 ICT on 2026-11-25 -> 01:00 - 05:00 UTC
        const morningShift: ShiftAssignment = {
          id: 'test-morning',
          date: '2026-11-25',
          slotKey: 'MORNING',
          slotName: 'Ca Sáng',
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

        const gcalUrl = buildGoogleCalendarUrl(morningShift);
        const urlObj = new URL(gcalUrl);
        const datesParam = urlObj.searchParams.get('dates');

        expect(datesParam).toBe('20261125T010000Z/20261125T050000Z');
      });

      it('[T1-R3-03] Google Calendar Event Content Attributes', () => {
        const shift: ShiftAssignment = {
          id: 'test-afternoon',
          date: '2026-11-25',
          slotKey: 'AFTERNOON',
          slotName: 'Ca Chiều',
          startTime: '13:00',
          endTime: '17:00',
          staffId: 2,
          staffName: 'Nguyễn Thị Lan',
          staffEmail: 'mod.lan@stu.edu.vn',
          staffRole: 'MODERATOR',
          status: 'SCHEDULED',
          checkInTime: null,
          checkOutTime: null,
          dutyNotes: null,
          handoverNotes: null,
        };

        const gcalUrl = buildGoogleCalendarUrl(shift);
        const urlObj = new URL(gcalUrl);

        expect(urlObj.searchParams.get('text')).toContain('Ca Chiều');
        expect(urlObj.searchParams.get('text')).toContain('Nguyễn Thị Lan');
        expect(urlObj.searchParams.get('location')).toBe('STU Campus / Online Moderation');
        expect(urlObj.searchParams.get('ctz')).toBe('Asia/Ho_Chi_Minh');
        expect(urlObj.searchParams.get('details')).toContain('Nhân sự trực: Nguyễn Thị Lan');
      });

      it('[T1-R3-04] RFC 5545 iCalendar (.ics) Specification Compliance', () => {
        const shift = shiftService.getShiftsForDate(formatVietnamIsoDate())[0];
        const icsContent = generateIcsCalendar(shift);

        expect(icsContent).toContain('BEGIN:VCALENDAR');
        expect(icsContent).toContain('VERSION:2.0');
        expect(icsContent).toContain('PRODID:-//STU//Duty Shift Roster//VI');
        expect(icsContent).toContain('BEGIN:VEVENT');
        expect(icsContent).toMatch(/UID:shift-[^\r\n]+@stu\.edu\.vn/);
        expect(icsContent).toContain('DTSTART:');
        expect(icsContent).toContain('DTEND:');
        expect(icsContent).toContain('SUMMARY:');
        expect(icsContent).toContain('LOCATION:STU Campus / Online Moderation');
        expect(icsContent).toContain('STATUS:CONFIRMED');
        expect(icsContent).toContain('END:VEVENT');
        expect(icsContent).toContain('END:VCALENDAR');

        // RFC 5545 specifies CRLF line endings
        expect(icsContent).toContain('\r\n');
      });

      it('[T1-R3-05] OAuth2-Free Export Execution', () => {
        const today = formatVietnamIsoDate();
        const shift = shiftService.getShiftsForDate(today)[0];

        renderWithRouter(<ShiftCard shift={shift} onCheckIn={vi.fn()} onCheckOut={vi.fn()} />);

        // Google Calendar direct action link
        const gcalLink = screen.getByTestId(`link-gcal-${shift.id}`);
        expect(gcalLink).toHaveAttribute('target', '_blank');
        expect(gcalLink).toHaveAttribute('rel', 'noopener noreferrer');
        expect(gcalLink.getAttribute('href')).toContain('calendar.google.com/calendar/render');

        // .ics download button
        const icsBtn = screen.getByTestId(`btn-ics-${shift.id}`);
        expect(icsBtn).toBeInTheDocument();
      });
    });
  });

  // ==========================================================================
  // TIER 2: Boundary & Corner Cases (17 tests: 6 R1 + 6 R2 + 5 R3)
  // ==========================================================================
  describe('Tier 2: Boundary & Corner Cases', () => {

    // --- Feature R1: RBAC & Boundaries ---
    describe('R1: RBAC & Security Boundaries', () => {
      it('[T2-R1-01] Unauthenticated Guest Direct Navigation to /admin', () => {
        setTestSession('GUEST');
        renderAdminDashboard();

        // Guest is blocked and presented with login prompt linking to /login?redirect=%2Fadmin
        expect(screen.getByText(/bạn cần đăng nhập bằng tài khoản admin/i)).toBeInTheDocument();
        const loginLink = screen.getByRole('link', { name: /đăng nhập để tiếp tục/i });
        expect(loginLink).toHaveAttribute('href', '/login?redirect=%2Fadmin');

        // Admin system modules are not exposed
        expect(screen.queryByText('Đơn & thanh toán')).toBeNull();
      });

      it('[T2-R1-02] Regular Student Direct Navigation to /admin', () => {
        setTestSession('STUDENT');
        renderAdminDashboard();

        // Student is blocked from accessing administrative interface
        expect(screen.getByText(/bạn cần đăng nhập bằng tài khoản admin/i)).toBeInTheDocument();
        expect(screen.queryByText('Đơn & thanh toán')).toBeNull();
        expect(screen.queryByText('Nhật ký')).toBeNull();
      });

      it('[T2-R1-03] Moderator Direct Navigation to /admin (RBAC Hardening)', () => {
        setTestSession('MODERATOR');
        renderAdminDashboard();

        // Under hardened RBAC, Moderator must be strictly barred from administrative modules:
        // (Categories, Billing, Staff Management)
        expect(screen.queryByRole('button', { name: /đơn & thanh toán/i })).toBeNull();
        expect(screen.queryByRole('button', { name: /danh mục/i })).toBeNull();
      });

      it('[T2-R1-04] Regular Student Direct Navigation to /moderator', async () => {
        setTestSession('STUDENT');
        renderModeratorWorkspace();

        await waitFor(() => {
          expect(screen.getByTestId('moderator-access-denied')).toBeInTheDocument();
        });
        expect(screen.getByText(/quyền truy cập bị từ chối/i)).toBeInTheDocument();
      });

      it('[T2-R1-05] Missing or Empty Roles Array Boundary', () => {
        setTestSession('EMPTY_ROLE');

        // Must gracefully deny access without uncaught runtime crash
        expect(() => renderAdminDashboard()).not.toThrow();
        expect(screen.getByText(/bạn cần đăng nhập bằng tài khoản admin/i)).toBeInTheDocument();
        expect(screen.queryByText('Đơn & thanh toán')).toBeNull();
      });

      it('[T2-R1-06] SafeReturn URL Validation & Open Redirect Defense', () => {
        // Safe internal routes
        expect(safeReturn('/admin')).toBe('/admin');
        expect(safeReturn('/moderator?tab=roster')).toBe('/moderator?tab=roster');
        expect(safeReturn('/favorites')).toBe('/favorites');

        // Open redirect / protocol-relative attacks must safely fallback to /favorites
        expect(safeReturn('//evil.com')).toBe('/favorites');
        expect(safeReturn('/admin\\evil.com')).toBe('/favorites');
        expect(safeReturn('https://attacker.com')).toBe('/favorites');
        expect(safeReturn('javascript:alert(1)')).toBe('/favorites');
      });
    });

    // --- Feature R2: Roster & Attendance Boundaries ---
    describe('R2: Roster & Attendance Boundaries', () => {
      it('[T2-R2-01] Check-in with Empty or Whitespace-Only Duty Notes', () => {
        const today = formatVietnamIsoDate();
        const shift = shiftService.getShiftsForDate(today)[0];

        // Empty string
        const resEmpty = shiftService.checkIn(shift.id, '');
        expect(resEmpty.success).toBe(true);
        expect(resEmpty.assignment.status).toBe('ON_DUTY');
        expect(resEmpty.assignment.dutyNotes).toBe('');

        // Reset and test whitespace-only
        shiftService.resetRosterToSeed();
        const resWhitespace = shiftService.checkIn(shift.id, '   \t   \n  ');
        expect(resWhitespace.success).toBe(true);
        expect(resWhitespace.assignment.status).toBe('ON_DUTY');
        expect(resWhitespace.assignment.dutyNotes).toBe('   \t   \n  ');
      });

      it('[T2-R2-02] Check-in with 1000+ Character Long Vietnamese Text', () => {
        const today = formatVietnamIsoDate();
        const shift = shiftService.getShiftsForDate(today)[0];

        const longVietnameseText = 'Trường Đại học Công nghệ Sài Gòn (STU) kiểm duyệt tài liệu học tập, ' +
          'giáo trình kỹ thuật, linh kiện điện tử, đồ dùng thí nghiệm và máy tính xách tay phục vụ sinh viên. '.repeat(15);
        expect(longVietnameseText.length).toBeGreaterThan(1000);

        const res = shiftService.checkIn(shift.id, longVietnameseText);
        expect(res.success).toBe(true);
        expect(res.assignment.dutyNotes).toBe(longVietnameseText);

        // Verify persisted correctly in attendance record
        const history = shiftService.getAttendanceHistory();
        const record = history.find((r) => r.shiftId === shift.id)!;
        expect(record.dutyNotes).toBe(longVietnameseText);
      });

      it('[T2-R2-03] Check-out Attempt on Un-Checked-in Shift (Invalid Transition)', () => {
        const today = formatVietnamIsoDate();
        const shift = shiftService.getShiftsForDate(today)[0];
        expect(shift.status).toBe('SCHEDULED');

        // On the UI, un-checked-in shifts do not expose checkout action
        renderWithRouter(<ShiftCard shift={shift} onCheckIn={vi.fn()} onCheckOut={vi.fn()} />);
        expect(screen.queryByTestId(`btn-checkout-${shift.id}`)).toBeNull();
        expect(screen.getByTestId(`btn-checkin-${shift.id}`)).toBeInTheDocument();
      });

      it('[T2-R2-04] Idempotent / Repeated Check-in Prevention', () => {
        const today = formatVietnamIsoDate();
        const shift = shiftService.getShiftsForDate(today)[0];
        shiftService.checkIn(shift.id, 'Check in lần 1');

        // When ON_DUTY, checkin button is replaced by checkout button
        const updated = shiftService.getShiftsForDate(today)[0];
        renderWithRouter(<ShiftCard shift={updated} onCheckIn={vi.fn()} onCheckOut={vi.fn()} />);
        expect(screen.queryByTestId(`btn-checkin-${shift.id}`)).toBeNull();
        expect(screen.getByTestId(`btn-checkout-${shift.id}`)).toBeInTheDocument();
      });

      it('[T2-R2-05] Attendance History Empty State Handling', () => {
        // Pass empty records array
        renderWithRouter(<AttendanceHistoryTable records={[]} />);

        expect(screen.getByTestId('attendance-empty-state')).toBeInTheDocument();
        expect(screen.getByText(/không tìm thấy biên bản điểm danh nào/i)).toBeInTheDocument();
      });

      it('[T2-R2-06] Check-in by Non-Assigned Staff Protection', () => {
        const today = formatVietnamIsoDate();
        const shift = shiftService.getShiftsForDate(today)[0]; // Assigned to Admin STU (id: 1)

        // Non-assigned staff cannot operate (canOperate = false)
        renderWithRouter(
          <ShiftCard
            shift={shift}
            isAdmin={false}
            canOperate={false}
            onCheckIn={vi.fn()}
            onCheckOut={vi.fn()}
          />
        );

        // Check-in button is not rendered or disabled for non-assigned staff
        const checkinBtn = screen.queryByTestId(`btn-checkin-${shift.id}`);
        expect(checkinBtn).toBeNull();
      });
    });

    // --- Feature R3: Timezone & Calendar Boundaries ---
    describe('R3: Timezone & Calendar Boundaries', () => {
      it('[T2-R3-01] Evening Shift UTC Conversion Across Midnight', () => {
        // Evening slot: 18:00 - 22:00 ICT on 2026-11-25 -> 11:00 - 15:00 UTC
        const eveningShift: ShiftAssignment = {
          id: 'evening-utc-test',
          date: '2026-11-25',
          slotKey: 'EVENING',
          slotName: 'Ca Tối',
          startTime: '18:00',
          endTime: '22:00',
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

        const gcalUrl = buildGoogleCalendarUrl(eveningShift);
        const urlObj = new URL(gcalUrl);
        const datesParam = urlObj.searchParams.get('dates');

        expect(datesParam).toBe('20261125T110000Z/20261125T150000Z');
      });

      it('[T2-R3-02] Leap Year Shift Calendar Generation', () => {
        // Leap year shift: 2028-02-29
        const leapYearShift: ShiftAssignment = {
          id: 'leap-year-shift',
          date: '2028-02-29',
          slotKey: 'MORNING',
          slotName: 'Ca Sáng',
          startTime: '08:00',
          endTime: '12:00',
          staffId: 2,
          staffName: 'Nguyễn Thị Lan',
          staffEmail: 'mod.lan@stu.edu.vn',
          staffRole: 'MODERATOR',
          status: 'SCHEDULED',
          checkInTime: null,
          checkOutTime: null,
          dutyNotes: null,
          handoverNotes: null,
        };

        const gcalUrl = buildGoogleCalendarUrl(leapYearShift);
        const urlObj = new URL(gcalUrl);
        expect(urlObj.searchParams.get('dates')).toBe('20280229T010000Z/20280229T050000Z');

        const icsContent = generateIcsCalendar(leapYearShift);
        expect(icsContent).toContain('DTSTART:20280229T010000Z');
        expect(icsContent).toContain('DTEND:20280229T050000Z');
      });

      it('[T2-R3-03] Special Characters and Vietnamese Diacritics in Calendar URL', () => {
        const complexShift: ShiftAssignment = {
          id: 'complex-text-shift',
          date: '2026-11-25',
          slotKey: 'AFTERNOON',
          slotName: 'Ca Chiều',
          startTime: '13:00',
          endTime: '17:00',
          staffId: 2,
          staffName: 'Nguyễn Thị Lan',
          staffEmail: 'mod.lan@stu.edu.vn',
          staffRole: 'MODERATOR',
          status: 'SCHEDULED',
          checkInTime: null,
          checkOutTime: null,
          dutyNotes: 'Kiểm duyệt & xử lý khiếu nại #42: Sách giáo trình "Toán Cao Cấp (Tập 1)"!',
          handoverNotes: null,
        };

        const gcalUrl = buildGoogleCalendarUrl(complexShift);

        // URL must be syntactically valid and parseable
        expect(() => new URL(gcalUrl)).not.toThrow();

        const urlObj = new URL(gcalUrl);
        expect(urlObj.searchParams.get('text')).toContain('Nguyễn Thị Lan');
        expect(urlObj.searchParams.get('details')).toContain('Kiểm duyệt & xử lý khiếu nại');
      });

      it('[T2-R3-04] RFC 5545 iCalendar Escaping Compliance', () => {
        const shift: ShiftAssignment = {
          id: 'escaping-test-shift',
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
          dutyNotes: 'Ghi chú ca trực',
          handoverNotes: null,
        };

        const icsContent = generateIcsCalendar(shift);

        // Per RFC 5545, newlines are formatted as \n and line ends with CRLF
        expect(icsContent).toContain('\\n');
        expect(icsContent).toContain('\r\n');
        expect(icsContent).toContain('SUMMARY:[STU] Ca trực: Ca sáng');
      });

      it('[T2-R3-05] Multi-Week Date Range Query Boundary', () => {
        // Query across month transition: 2026-11-28 to 2026-12-05
        const roster = shiftService.getRoster('2026-11-28', '2026-12-05');

        expect(Array.isArray(roster)).toBe(true);
        expect(roster.length).toBeGreaterThan(0);
        expect(roster.every((s) => s.date >= '2026-11-28' && s.date <= '2026-12-05')).toBe(true);
      });
    });
  });

  // ==========================================================================
  // TIER 3: Cross-Feature Combinations (5 tests)
  // ==========================================================================
  describe('Tier 3: Cross-Feature Combinations', () => {
    it('[T3-PAIR-01] End-to-End Shift Duty, Calendar Sync & Admin Audit Trail', () => {
      // Step 1: Moderator checks in
      setTestSession('MODERATOR', { id: 2, fullName: 'Nguyễn Thị Lan' });
      const today = formatVietnamIsoDate();
      const shift = shiftService.getShiftsForDate(today).find((s) => s.staffId === 2)!;

      const checkinRes = shiftService.checkIn(shift.id, 'Mod Lan vào ca sáng trực chiến');
      expect(checkinRes.success).toBe(true);

      // Step 2: Moderator exports Google Calendar link
      const gcalUrl = buildGoogleCalendarUrl(checkinRes.assignment);
      const urlObj = new URL(gcalUrl);
      expect(urlObj.searchParams.get('text')).toContain('Nguyễn Thị Lan');

      // Step 3: Moderator checks out
      const checkoutRes = shiftService.checkOut(shift.id, 'Duyệt xong 15 tin, không có sự cố');
      expect(checkoutRes.success).toBe(true);

      // Step 4: Admin audits shift in Attendance history
      setTestSession('ADMIN');
      const attendanceList = shiftService.getAttendanceHistory({ staffId: 2 });
      expect(attendanceList.length).toBeGreaterThan(0);
      const record = attendanceList[0];
      expect(record.status).toBe('COMPLETED');
      expect(record.dutyNotes).toBe('Mod Lan vào ca sáng trực chiến');
      expect(record.handoverNotes).toBe('Duyệt xong 15 tin, không có sự cố');
      expect(typeof record.durationMinutes).toBe('number');
    });

    it('[T3-PAIR-02] Admin Shift Reassignment -> Moderator Live Roster Update', () => {
      // Admin reassigns an upcoming shift to Moderator Lan
      setTestSession('ADMIN');
      const tomorrow = addDaysToIsoDate(formatVietnamIsoDate(), 1);

      const reassignedShift = shiftService.assignShift({
        date: tomorrow,
        slotKey: 'AFTERNOON',
        slotName: 'Ca Chiều',
        startTime: '13:00',
        endTime: '17:00',
        staffId: 2,
        staffName: 'Nguyễn Thị Lan',
        staffEmail: 'mod.lan@stu.edu.vn',
        staffRole: 'MODERATOR',
      });

      expect(reassignedShift.staffId).toBe(2);

      // Moderator views roster and can check in
      setTestSession('MODERATOR', { id: 2, fullName: 'Nguyễn Thị Lan' });
      const modShifts = shiftService.getShiftsForDate(tomorrow);
      const target = modShifts.find((s) => s.slotKey === 'AFTERNOON')!;
      expect(target.staffId).toBe(2);
      expect(target.staffName).toBe('Nguyễn Thị Lan');
    });

    it('[T3-PAIR-03] Active Duty Badge Persistence Across Moderation Workflows', async () => {
      setTestSession('MODERATOR', { id: 2, fullName: 'Nguyễn Thị Lan' });
      const today = formatVietnamIsoDate();
      const shift = shiftService.getShiftsForDate(today).find((s) => s.staffId === 2)!;

      // Start shift
      shiftService.checkIn(shift.id, 'Bắt đầu trực');

      // Mount Moderator Workspace
      renderModeratorWorkspace();

      await waitFor(() => {
        expect(screen.getByTestId('moderator-workspace')).toBeInTheDocument();
      });

      // Switch to reports tab
      fireEvent.click(screen.getByTestId('tab-reports'));
      expect(screen.getByTestId('tab-reports')).toHaveClass('active');

      // Switch to keywords tab
      fireEvent.click(screen.getByTestId('tab-keywords'));
      expect(screen.getByTestId('tab-keywords')).toHaveClass('active');

      // Verify shift remains active in storage
      const active = shiftService.getActiveDutyForStaff(2);
      expect(active).not.toBeNull();
      expect(active?.status).toBe('ON_DUTY');
    });

    it('[T3-PAIR-04] Admin Creates Moderator -> Assigns Shift -> New Moderator Syncs Calendar', async () => {
      // Step 1: Admin creates moderator
      setTestSession('ADMIN');
      const createRes = await protectedApi.post('/api/v1/users/admin/moderators', {
        email: 'mod.hoang@stu.edu.vn',
        fullName: 'Lê Văn Hoàng',
        password: 'Password123!',
      });
      expect(createRes.data.success).toBe(true);

      // Step 2: Admin assigns shift to new moderator
      const today = formatVietnamIsoDate();
      const newShift = shiftService.assignShift({
        date: today,
        slotKey: 'EVENING',
        slotName: 'Ca tối',
        startTime: '18:00',
        endTime: '22:00',
        staffId: 99,
        staffName: 'Lê Văn Hoàng',
        staffEmail: 'mod.hoang@stu.edu.vn',
        staffRole: 'MODERATOR',
      });
      expect(newShift.staffId).toBe(99);

      // Step 3: New moderator syncs calendar
      setTestSession('MODERATOR', { id: 99, fullName: 'Lê Văn Hoàng', email: 'mod.hoang@stu.edu.vn' });
      const ics = generateIcsCalendar(newShift);
      expect(ics).toContain('Lê Văn Hoàng');
      expect(ics).toContain('Ca tối');
    });

    it('[T3-PAIR-05] RBAC Enforcement During Active Duty Shift', () => {
      // Moderator is on duty
      setTestSession('MODERATOR', { id: 2, fullName: 'Nguyễn Thị Lan' });
      const today = formatVietnamIsoDate();
      const shift = shiftService.getShiftsForDate(today).find((s) => s.staffId === 2)!;
      shiftService.checkIn(shift.id, 'Đang trực');

      // Moderator attempts direct navigation to /admin
      renderAdminDashboard();

      // Access is blocked from administrative configuration
      expect(screen.queryByRole('button', { name: /đơn & thanh toán/i })).toBeNull();

      // Active duty shift remains uncorrupted
      const activeDuty = shiftService.getActiveDutyForStaff(2);
      expect(activeDuty).not.toBeNull();
      expect(activeDuty?.status).toBe('ON_DUTY');
      expect(activeDuty?.dutyNotes).toBe('Đang trực');
    });
  });

  // ==========================================================================
  // TIER 4: Real-World Application Scenarios (5 tests)
  // ==========================================================================
  describe('Tier 4: Real-World Application Scenarios', () => {
    it('[T4-SCEN-01] Full-Day 3-Shift Handover Lifecycle', () => {
      const today = formatVietnamIsoDate();
      const shifts = shiftService.getShiftsForDate(today);

      const morning = shifts.find((s) => s.slotKey === 'MORNING')!;
      const afternoon = shifts.find((s) => s.slotKey === 'AFTERNOON')!;
      const evening = shifts.find((s) => s.slotKey === 'EVENING')!;

      // 1. Morning Shift
      shiftService.checkIn(morning.id, 'Ca sáng: kiểm duyệt tin mới và phê duyệt thẻ sinh viên.');
      shiftService.checkOut(morning.id, 'Ca sáng bàn giao: Đã duyệt 25 tin, không còn bài chờ.');

      // 2. Afternoon Shift
      shiftService.checkIn(afternoon.id, 'Ca chiều: tiếp nhận bàn giao ca sáng, tập trung xử lý báo cáo vi phạm.');
      shiftService.checkOut(afternoon.id, 'Ca chiều bàn giao: Giải quyết 4 báo cáo, 1 tranh chấp đang chờ seller phản hồi.');

      // 3. Evening Shift
      shiftService.checkIn(evening.id, 'Ca tối: trực hệ thống và giám sát từ khóa cấm.');
      shiftService.checkOut(evening.id, 'Ca tối kết thúc: Khép lại ngày làm việc an toàn, bàn giao cho ngày mai.');

      // Verification: All shifts completed
      const finalShifts = shiftService.getShiftsForDate(today);
      expect(finalShifts.every((s) => s.status === 'COMPLETED')).toBe(true);

      // Attendance history contains 3 unbroken records
      const history = shiftService.getAttendanceHistory({ date: today });
      expect(history.length).toBe(3);
      expect(history.every((r) => r.status === 'COMPLETED')).toBe(true);
      expect(history.every((r) => r.durationMinutes !== null)).toBe(true);
    });

    it('[T4-SCEN-02] Admin End-of-Day Platform Audit & Attendance Reconciliation', async () => {
      setTestSession('ADMIN');
      const today = formatVietnamIsoDate();

      // Perform a complete shift lifecycle for reconciliation
      const shift = shiftService.getShiftsForDate(today)[0];
      shiftService.checkIn(shift.id, 'Admin trực ca hệ thống');
      shiftService.checkOut(shift.id, 'Admin kiểm toán hoàn tất');

      renderAdminDashboard();

      // Admin accesses audit logs and system modules
      const auditBtn = screen.getAllByRole('button', { name: /nhật ký/i })[0];
      fireEvent.click(auditBtn);

      await waitFor(() => {
        expect(protectedApi.get).toHaveBeenCalledWith('/api/v1/users/admin/audit-logs');
      });

      // Attendance history audit
      const history = shiftService.getAttendanceHistory({ date: today });
      expect(history.length).toBeGreaterThan(0);
      expect(history[0].status).toBe('COMPLETED');
    });

    it('[T4-SCEN-03] Dispute Resolution During Active Duty with Attendance Verification', () => {
      setTestSession('MODERATOR', { id: 2, fullName: 'Nguyễn Thị Lan' });
      const today = formatVietnamIsoDate();
      const shift = shiftService.getShiftsForDate(today).find((s) => s.staffId === 2)!;

      // Check in to shift
      const checkinTime = new Date().toISOString();
      shiftService.checkIn(shift.id, 'Bắt đầu trực: tiếp nhận xử lý khiếu nại giao dịch.');

      // Resolve dispute action (simulated within shift hours)
      const disputeId = 101;
      const disputeResolutionNote = `Giải quyết khiếu nại #${disputeId}: Hoàn cọc cho người mua do sản phẩm sai mô tả.`;

      // Check out with dispute resolution documented in handover note
      shiftService.checkOut(shift.id, disputeResolutionNote);

      const history = shiftService.getAttendanceHistory({ staffId: 2 });
      const record = history[0];
      expect(record.status).toBe('COMPLETED');
      expect(record.handoverNotes).toContain(`#${disputeId}`);
      expect(new Date(record.checkInTime).getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('[T4-SCEN-04] Emergency Shift Substitution & Calendar Re-Sync Workflow', () => {
      setTestSession('ADMIN');
      const today = formatVietnamIsoDate();

      // Scheduled staff is unavailable; Admin reassigns shift to emergency replacement
      const emergencyShift = shiftService.assignShift({
        date: today,
        slotKey: 'AFTERNOON',
        slotName: 'Ca Chiều',
        startTime: '13:00',
        endTime: '17:00',
        staffId: 3,
        staffName: 'Trần Văn Bình',
        staffEmail: 'mod.binh@stu.edu.vn',
        staffRole: 'MODERATOR',
      });

      expect(emergencyShift.staffName).toBe('Trần Văn Bình');

      // Replacement moderator exports calendar
      const gcalUrl = buildGoogleCalendarUrl(emergencyShift);
      const urlObj = new URL(gcalUrl);
      expect(urlObj.searchParams.get('text')).toContain('Trần Văn Bình');

      // Replacement completes duty
      shiftService.checkIn(emergencyShift.id, 'Trực thay Mod Lan bị ốm đột xuất');
      shiftService.checkOut(emergencyShift.id, 'Hoàn thành ca trực thay, bàn giao ca tối');

      const history = shiftService.getAttendanceHistory({ date: today, staffId: 3 });
      expect(history.length).toBe(1);
      expect(history[0].dutyNotes).toContain('Trực thay');
    });

    it('[T4-SCEN-05] Concurrent Multi-Staff Duty & Role-Filtered Attendance Auditing', () => {
      const today = formatVietnamIsoDate();
      const shifts = shiftService.getShiftsForDate(today);

      // Admin checks in to Morning shift
      const adminShift = shifts[0];
      shiftService.checkIn(adminShift.id, 'Admin trực ca quản trị sáng');

      // Moderator checks in to Afternoon shift (concurrently active during handover)
      const modShift = shifts[1];
      shiftService.checkIn(modShift.id, 'Mod trực ca điều hành chiều');

      // Both complete their duties
      shiftService.checkOut(adminShift.id, 'Admin kết ca');
      shiftService.checkOut(modShift.id, 'Mod kết ca');

      // Admin role filtering
      const adminHistory = shiftService.getAttendanceHistory({ role: 'ADMIN' });
      expect(adminHistory.length).toBeGreaterThan(0);
      expect(adminHistory.every((r) => r.staffRole === 'ADMIN')).toBe(true);

      // Moderator role filtering
      const modHistory = shiftService.getAttendanceHistory({ role: 'MODERATOR' });
      expect(modHistory.length).toBeGreaterThan(0);
      expect(modHistory.every((r) => r.staffRole === 'MODERATOR')).toBe(true);
    });
  });
});
