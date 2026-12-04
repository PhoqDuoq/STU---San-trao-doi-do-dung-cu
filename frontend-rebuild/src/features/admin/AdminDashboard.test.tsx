import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AdminDashboardPage } from './AdminDashboard';
import { protectedApi } from '@/features/session/client';

let mockSession: any = {
  status: 'authenticated',
  user: {
    id: 1,
    fullName: 'Admin STU',
    roles: ['ADMIN'],
    verificationStatus: 'VERIFIED',
    accountStatus: 'ACTIVE',
  },
  retry: () => undefined,
};

vi.mock('@/features/session/Session', () => ({
  useSession: () => mockSession,
}));

vi.mock('@/features/session/client', () => ({
  clearSession: vi.fn(),
  sessionGeneration: vi.fn(() => 1),
  protectedApi: {
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
  publicApi: {
    get: vi.fn(),
  },
}));

function renderAdmin() {
  return render(
    <MemoryRouter>
      <AdminDashboardPage />
    </MemoryRouter>
  );
}

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession = {
      status: 'authenticated',
      user: {
        id: 1,
        fullName: 'Admin STU',
        roles: ['ADMIN'],
        verificationStatus: 'VERIFIED',
        accountStatus: 'ACTIVE',
      },
      retry: () => undefined,
    };
    vi.mocked(protectedApi.get).mockImplementation((url: string) => {
      if (url === '/api/v1/listings') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              content: [
                { id: 1, sellerId: 5, title: 'Laptop Dell', price: 9000000, status: 'PUBLISHED', createdAt: new Date().toISOString(), category: { name: 'Điện tử' } },
              ],
              page: 0,
              size: 8,
              totalElements: 1,
              totalPages: 1,
              last: true,
            },
          },
        });
      }
      if (url === '/api/v1/users/admin/users') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              content: [
                { id: 5, fullName: 'Trần Văn Sinh Viên', email: 'student@stu.edu.vn', studentCode: 'DH52100005', roles: ['STUDENT'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED', createdAt: new Date().toISOString() },
              ],
              totalElements: 1,
            },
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
      if (url === '/api/v1/billing/packages/all' || url === '/api/v1/billing/packages') {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              { id: 1, packageCode: 'VIP_7D', name: 'Nâng cấp VIP', price: 99000, durationDays: 7, isActive: true },
            ],
          },
        });
      }
      if (url === '/api/v1/invoices') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              content: [
                {
                  id: 9,
                  invoiceCode: 'INV-2026-001',
                  userId: 15,
                  listingId: 101,
                  packageName: 'Nâng cấp VIP',
                  amount: 99000,
                  status: 'PAID',
                  createdAt: new Date().toISOString(),
                },
                {
                  id: 10,
                  invoiceCode: 'INV-2026-002',
                  userId: 16,
                  listingId: 102,
                  packageName: 'Gói Thường',
                  amount: 50000,
                  status: 'CANCELLED',
                  createdAt: new Date().toISOString(),
                },
              ],
              page: 0,
              size: 10,
              totalElements: 2,
              totalPages: 1,
              last: true,
            },
          },
        });
      }
      if (url === '/api/v1/categories') {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              {
                id: 1,
                name: 'Giáo trình & Sách học tập',
                slug: 'giao-trinh-sach',
                isActive: true,
                createdAt: new Date().toISOString(),
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: { content: [], totalElements: 0 } } });
    });
  });

  it('loads platform KPI overview without operational moderation queues and toggles mobile menu', async () => {
    renderAdmin();

    await waitFor(() => {
      expect(screen.getByText('Tổng người dùng')).toBeInTheDocument();
      expect(screen.getByText('Giao dịch thanh toán')).toBeInTheDocument();
      expect(screen.getByText('Doanh thu nền tảng')).toBeInTheDocument();
      expect(screen.getByText('Gói dịch vụ hoạt động')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Giao dịch & Hóa đơn gần đây/i })).toBeInTheDocument();
    });

    // Operational moderation panels & nav links must be removed
    expect(screen.queryByRole('button', { name: /quản lý tin đăng/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /chăm sóc người dùng/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /xử phạt vi phạm/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /từ khóa cấm/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Queue cần xử lý')).not.toBeInTheDocument();

    const menuBtn = screen.getByRole('button', { name: 'Mở menu' });
    expect(document.querySelector('.admin-sidebar')).not.toHaveClass('mobile-open');
    fireEvent.click(menuBtn);
    expect(document.querySelector('.admin-sidebar')).toHaveClass('mobile-open');
    fireEvent.click(menuBtn);
    expect(document.querySelector('.admin-sidebar')).not.toHaveClass('mobile-open');
  });

  it('mounts ShiftRosterView in Lịch trực & Điểm danh section', async () => {
    renderAdmin();

    fireEvent.click(screen.getByRole('button', { name: /lịch trực & điểm danh/i }));

    await waitFor(() => {
      expect(screen.getByTestId('shift-roster-view')).toBeInTheDocument();
      expect(screen.getByTestId('shifts-grid')).toBeInTheDocument();
    });
  });

  it('derives seller leaderboard from backend data rather than static mock names', async () => {
    renderAdmin();

    await waitFor(() => {
      expect(screen.getAllByText('Người bán #5')[0]).toBeInTheDocument();
    });

    expect(screen.queryByText('Nguyễn Hồng')).not.toBeInTheDocument();
    expect(screen.queryByText('Phạm Thảo')).not.toBeInTheDocument();
  });

  it('renders the orders and payments section with invoice data from the billing backend', async () => {
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /đơn & thanh toán/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /đơn & thanh toán/i })).toBeInTheDocument();
      expect(screen.getByText('INV-2026-001')).toBeInTheDocument();
      expect(screen.getByText('Nâng cấp VIP')).toBeInTheDocument();
      expect(screen.getByText('INV-2026-002')).toBeInTheDocument();
      // Verifies paid-only revenue calculation (99.000 ₫ in metric card + invoice row)
      expect(screen.getAllByText('99.000 ₫').length).toBe(2);
      expect(screen.queryByText('149.000 ₫')).not.toBeInTheDocument();
    });
  });

  it('navigates overview KPI stat cards to their matching admin sections', async () => {
    renderAdmin();

    fireEvent.click(screen.getByRole('button', { name: /tổng người dùng/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /quản lý tài khoản sinh viên stu/i })).toBeInTheDocument();
    });

    // Return to overview and navigate to orders/packages via stat card
    fireEvent.click(screen.getAllByRole('button', { name: /tổng quan/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /gói dịch vụ hoạt động/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /gói dịch vụ hoạt động/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /đơn & thanh toán phí dịch vụ/i })).toBeInTheDocument();
      expect(screen.getByText('Nâng cấp VIP')).toBeInTheDocument();
    });
  });

  it('hides listing detail when viewing seller profile from invoice and returns when clicking back', async () => {
    const origGet = vi.mocked(protectedApi.get).getMockImplementation();
    vi.mocked(protectedApi.get).mockImplementation((url: string, config?: any) => {
      if (url === '/api/v1/listings/101') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              id: 101,
              sellerId: 5,
              title: 'Laptop Dell',
              price: 9000000,
              status: 'PUBLISHED',
              createdAt: new Date().toISOString(),
              category: { name: 'Điện tử' },
            },
          },
        });
      }
      if (url === '/api/v1/users/5') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              id: 5,
              fullName: 'Trần Văn Sinh Viên',
              email: 'sinhvien5@stu.edu.vn',
              phone: '0901234567',
              studentCode: 'DH52100005',
              verificationStatus: 'VERIFIED',
              accountStatus: 'ACTIVE',
              verifiedAt: '2026-11-01T10:00:00Z',
              createdAt: '2026-10-01T10:00:00Z',
              roles: ['STUDENT'],
            },
          },
        });
      }
      if (url === '/api/v1/users/5/public') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              id: 5,
              fullName: 'Trần Văn Sinh Viên',
              faculty: 'Khoa Công nghệ Thông tin',
              department: 'Kỹ thuật phần mềm',
            },
          },
        });
      }
      return origGet ? origGet(url, config) : Promise.resolve({ data: { success: true, data: { content: [], totalElements: 0 } } });
    });

    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /đơn & thanh toán/i })[0]);

    await waitFor(() => {
      expect(screen.getByText('Tin #101 →')).toBeInTheDocument();
    });

    // Click on listing reference in invoice to open read-only detail modal
    fireEvent.click(screen.getByText('Tin #101 →'));

    await waitFor(() => {
      expect(screen.getByText('Chi tiết tin')).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Xem chi tiết người bán/i })[0]).toBeInTheDocument();
    });

    // Moderation action buttons are not exposed in Admin listing detail modal
    expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Từ chối' })).not.toBeInTheDocument();

    // Click "Xem chi tiết người bán"
    fireEvent.click(screen.getAllByRole('button', { name: /Xem chi tiết người bán/i })[0]);

    await waitFor(() => {
      expect(screen.queryByText('Chi tiết tin')).not.toBeInTheDocument();
      expect(screen.getByText('Hồ sơ người bán STU')).toBeInTheDocument();
      expect(screen.getAllByText('Trần Văn Sinh Viên')[0]).toBeInTheDocument();
      expect(screen.getAllByText('DH52100005')[0]).toBeInTheDocument();
      expect(screen.getAllByText('Khoa Công nghệ Thông tin')[0]).toBeInTheDocument();
      expect(screen.getAllByText('Kỹ thuật phần mềm')[0]).toBeInTheDocument();
    });

    const backBtn = screen.getAllByRole('button', { name: /Quay lại chi tiết tin/i })[0];
    fireEvent.click(backBtn);

    await waitFor(() => {
      expect(screen.queryByText('Hồ sơ người bán STU')).not.toBeInTheDocument();
      expect(screen.getByText('Chi tiết tin')).toBeInTheDocument();
      expect(screen.getAllByText('Laptop Dell')[0]).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole('button', { name: 'Đóng' })[0]);

    // Verify Users section retains USERS & STAFF only (no VERIFICATIONS subtab)
    fireEvent.click(screen.getAllByRole('button', { name: /người dùng & sv/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /người dùng & sinh viên/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /kiểm duyệt viên/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /xác thực thẻ sv/i })).not.toBeInTheDocument();
    });
  });

  it('denies access to /admin when user only has MODERATOR role', () => {
    mockSession = {
      status: 'authenticated',
      user: {
        id: 2,
        fullName: 'Moderator STU',
        roles: ['MODERATOR', 'ROLE_MODERATOR'],
        verificationStatus: 'VERIFIED',
        accountStatus: 'ACTIVE',
      },
      retry: () => undefined,
    };

    renderAdmin();

    expect(screen.getByText(/bạn cần đăng nhập bằng tài khoản admin/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /đơn & thanh toán/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /quản lý danh mục/i })).not.toBeInTheDocument();
  });

  it('navigates to sales & KPI section and renders platform metrics', async () => {
    renderAdmin();

    fireEvent.click(screen.getByRole('button', { name: /bán hàng & kpi/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /bán hàng & kpi/i })).toBeInTheDocument();
      expect(screen.getByText('Tổng giá trị hàng niêm yết')).toBeInTheDocument();
      expect(screen.getByText('Doanh thu gói cước')).toBeInTheDocument();
    });
  });

  it('navigates to categories section and renders active categories', async () => {
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /danh mục/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /danh mục sản phẩm STU/i })).toBeInTheDocument();
      expect(screen.getByText('Giáo trình & Sách học tập')).toBeInTheDocument();
      expect(screen.getByText('giao-trinh-sach')).toBeInTheDocument();
    });
  });
});
