/** RBAC E2E suite: admin/moderator separation and route guards. */

import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { AdminDashboardPage } from '@/features/admin/AdminDashboard';
import { ModeratorWorkspace } from '@/features/moderator/ModeratorWorkspace';
import { AccountMenu } from '@/features/session/AccountMenu';
import { safeReturn, protectedApi } from '@/features/session/client';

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


describe('RBAC E2E', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    setupDefaultApiMocks();
    setTestSession('ADMIN');
  });

  afterEach(() => {
    localStorage.clear();
  });

    describe('R1: Separation of Responsibilities & RBAC', () => {
      it('[T1-R1-01] Admin Access to System Administration Modules', async () => {
        setTestSession('ADMIN');
        renderAdminDashboard();

        // Admin Dashboard main heading confirms Admin workspace
        expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();

        // Admin dashboard retains and displays core system administration modules
        expect(screen.getAllByRole('button', { name: /danh mục/i })[0]).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /người dùng/i })[0]).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /kiểm duyệt viên/i })[0]).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /hoá đơn/i })[0]).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /nhật ký/i })[0]).toBeInTheDocument();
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
        const nav = screen.getByRole('navigation', { name: /menu kiểm duyệt/i });
        for (const name of [/tổng quan/i, /duyệt tin đăng/i, /báo cáo vi phạm/i, /từ khoá cấm/i, /nhật ký/i]) {
          expect(within(nav).getByRole('button', { name })).toBeInTheDocument();
        }
      });

      it('[T1-R1-04] Admin Moderator Account Management Workflow', async () => {
        setTestSession('ADMIN');
        renderAdminDashboard();

        fireEvent.click(screen.getAllByRole('button', { name: /kiểm duyệt viên/i })[0]);
        fireEvent.click(await screen.findByRole('button', { name: 'Tạo tài khoản' }));

        const dialog = screen.getByRole('dialog');
        fireEvent.change(within(dialog).getByLabelText(/họ và tên/i), { target: { value: 'Lê Moderator' } });
        fireEvent.change(within(dialog).getByLabelText(/^email/i), { target: { value: 'mod.le@stu.edu.vn' } });
        fireEvent.change(within(dialog).getByLabelText(/mật khẩu/i), { target: { value: 'Moderator@2026' } });
        fireEvent.change(within(dialog).getByLabelText(/số điện thoại/i), { target: { value: '0901234567' } });
        fireEvent.change(within(dialog).getByLabelText(/ngày sinh/i), { target: { value: '1995-05-10' } });
        fireEvent.change(within(dialog).getByLabelText(/số cccd/i), { target: { value: '079201001234' } });
        fireEvent.change(within(dialog).getByLabelText(/hộ khẩu thường trú/i), { target: { value: '180 Cao Lỗ, Quận 8, TP.HCM' } });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Tạo kiểm duyệt viên' }));

        await waitFor(() => {
          expect(protectedApi.post).toHaveBeenCalledWith(
            '/api/v1/users/admin/moderators',
            expect.objectContaining({ fullName: 'Lê Moderator', email: 'mod.le@stu.edu.vn', citizenId: '079201001234' })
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
        expect(screen.getByRole("heading", { name: /chỉ dành cho kiểm duyệt viên/i })).toBeInTheDocument();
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
});
