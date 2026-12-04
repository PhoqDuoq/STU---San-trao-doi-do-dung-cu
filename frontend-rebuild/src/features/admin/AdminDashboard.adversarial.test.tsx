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
    put: vi.fn(),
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

describe('AdminDashboardPage Adversarial & Edge Case Suite', () => {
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
      if (url === '/api/v1/listings' || url === '/api/v1/listings/pending') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              content: [
                {
                  id: 101,
                  sellerId: 5,
                  title: 'Máy tính Casio fx-580VN X',
                  price: 450000,
                  status: 'PENDING',
                  createdAt: new Date().toISOString(),
                  category: { name: 'Dụng cụ học tập' },
                },
              ],
              totalElements: 1,
            },
          },
        });
      }
      if (typeof url === 'string' && url.startsWith('/api/v1/listings/') && url !== '/api/v1/listings/pending') {
        const idMatch = url.match(/\/api\/v1\/listings\/(\d+)/);
        const lId = idMatch ? Number(idMatch[1]) : 999;
        return Promise.resolve({
          data: {
            success: true,
            data: {
              id: lId,
              sellerId: 77,
              title: 'Bàn phím cơ DareU EK87',
              price: 350000,
              status: 'PUBLISHED',
              createdAt: new Date().toISOString(),
              category: { name: 'Thiết bị điện tử' },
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
      if (url === '/api/v1/moderation/keywords') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              content: [
                {
                  id: 42,
                  keyword: 'tiền giả',
                  category: 'SCAM',
                  severity: 'AUTO_REJECT',
                  isActive: true,
                  createdAt: new Date().toISOString(),
                },
              ],
              totalElements: 1,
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
                {
                  id: 15,
                  fullName: 'Nguyễn Văn Test',
                  email: 'test@stu.edu.vn',
                  phone: '0912345678',
                  roles: ['STUDENT'],
                  accountStatus: 'ACTIVE',
                  verificationStatus: 'VERIFIED',
                  studentCode: 'DH52100015',
                  createdAt: new Date().toISOString(),
                },
              ],
              totalElements: 1,
            },
          },
        });
      }
      if (url === '/api/v1/moderation/reports') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              content: [
                {
                  id: 99,
                  targetType: 'LISTING',
                  targetId: 101,
                  reason: 'Lừa đảo mạo danh',
                  details: 'Yêu cầu chuyển khoản đặt cọc nhưng giao đồ hỏng',
                  evidenceImageUrl: 'https://cdn.stu.edu.vn/evidence/report99.png',
                  status: 'PENDING',
                  createdAt: new Date().toISOString(),
                },
              ],
              totalElements: 1,
            },
          },
        });
      }
      if (url === '/api/v1/billing/packages/all' || url === '/api/v1/billing/packages') {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              {
                id: 1,
                packageCode: 'BOOST_7D',
                name: 'Đẩy tin 7 ngày',
                description: 'Ghim đầu trang',
                price: 20000,
                durationDays: 7,
                priority: 1,
                isActive: true,
              },
            ],
          },
        });
      }
      if (url === '/api/v1/students/verifications') {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              {
                id: 10,
                userId: 15,
                userEmail: 'student.test@stu.edu.vn',
                studentCode: 'DH52100015',
                evidenceReference: '/uploads/the-sv-10.jpg',
                method: 'Thẻ sinh viên',
                status: 'PENDING',
                createdAt: new Date().toISOString(),
              },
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
                  id: 1,
                  invoiceCode: 'INV-STU-001',
                  userId: 15,
                  listingId: 101,
                  packageName: 'Đẩy tin VIP 7 ngày',
                  amount: 25000,
                  status: 'PAID',
                  createdAt: new Date().toISOString(),
                },
                {
                  id: 2,
                  invoiceCode: 'INV-STU-002',
                  userId: 16,
                  listingId: 102,
                  packageName: 'Đẩy tin thường 3 ngày',
                  amount: 15000,
                  status: 'PENDING',
                  createdAt: new Date().toISOString(),
                },
              ],
              totalElements: 2,
            },
          },
        });
      }
      if (typeof url === 'string' && url.includes('/api/v1/moderation/audit-logs')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              content: [
                {
                  id: 501,
                  moderatorId: 2,
                  actionType: 'APPROVE_LISTING',
                  targetType: 'LISTING',
                  targetId: 101,
                  reason: 'Nội dung hợp lệ theo quy chế chợ STU',
                  createdAt: new Date().toISOString(),
                },
              ],
              totalElements: 1,
            },
          },
        });
      }
      if (typeof url === 'string' && url.includes('/api/v1/users/admin/audit-logs')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              content: [
                {
                  id: 601,
                  actorId: 1,
                  actorEmail: 'admin@stu.edu.vn',
                  actorRole: 'ADMIN',
                  targetUserId: 2,
                  targetEmail: 'mod@stu.edu.vn',
                  targetRole: 'MODERATOR',
                  actionType: 'CREATE_MODERATOR',
                  details: 'Khởi tạo tài khoản kiểm duyệt viên STU',
                  createdAt: new Date().toISOString(),
                },
              ],
              totalElements: 1,
            },
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: { content: [], totalElements: 0 } } });
    });
  });

  it('strictly blocks MODERATOR, STUDENT, and GUEST roles from accessing /admin', () => {
    for (const roles of [['MODERATOR'], ['ROLE_MODERATOR'], ['STUDENT'], []]) {
      mockSession = {
        status: 'authenticated',
        user: {
          id: 2,
          fullName: 'Non-Admin User',
          roles,
          verificationStatus: 'VERIFIED',
          accountStatus: 'ACTIVE',
        },
        retry: () => undefined,
      };
      const { unmount } = renderAdmin();
      expect(screen.getByText(/bạn cần đăng nhập bằng tài khoản admin/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /đơn & thanh toán/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /quản lý danh mục/i })).not.toBeInTheDocument();
      unmount();
    }

    mockSession = { status: 'guest', user: null, retry: () => undefined };
    renderAdmin();
    expect(screen.getByRole('link', { name: /đăng nhập để tiếp tục/i })).toHaveAttribute('href', '/login?redirect=%2Fadmin');
  });

  it('safely denies access without crashing when session.user.roles is a malformed non-array value', () => {
    for (const malformedRoles of ['ADMIN', 'ROLE_ADMIN', null, undefined, {}, 123] as unknown[]) {
      mockSession = {
        status: 'authenticated',
        user: {
          id: 99,
          fullName: 'Malformed Roles User',
          roles: malformedRoles,
          verificationStatus: 'VERIFIED',
          accountStatus: 'ACTIVE',
        },
        retry: () => undefined,
      };
      const { unmount } = renderAdmin();
      expect(screen.getByText(/bạn cần đăng nhập bằng tài khoản admin/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /đơn & thanh toán/i })).not.toBeInTheDocument();
      expect(vi.mocked(protectedApi.get)).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('completely removes operational moderation sections from AdminDashboard', async () => {
    renderAdmin();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /trang quản trị stu marketplace/i })).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /quản lý tin đăng/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /kiểm duyệt tin/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /chăm sóc người dùng/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /xử phạt vi phạm/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /từ khóa cấm/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Queue cần xử lý')).not.toBeInTheDocument();
  });

  it('toggles category active status via switch control', async () => {
    vi.mocked(protectedApi.patch).mockResolvedValueOnce({ data: { success: true } });
    renderAdmin();

    // Navigate to categories section
    fireEvent.click(screen.getAllByRole('button', { name: /danh mục/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /danh mục sản phẩm STU/i })).toBeInTheDocument();
      expect(screen.getByText('Giáo trình & Sách học tập')).toBeInTheDocument();
    });

    // Toggle category switch
    const toggleSwitch = screen.getByRole('switch', { name: /ẩn danh mục giáo trình/i });
    fireEvent.click(toggleSwitch);

    await waitFor(() => {
      expect(vi.mocked(protectedApi.patch)).toHaveBeenCalledWith(
        '/api/v1/categories/1/status',
        null,
        expect.objectContaining({
          params: { active: false },
        })
      );
    });
  });

  it('mounts ShiftRosterView with ADMIN role in Lịch trực & Điểm danh section', async () => {
    renderAdmin();

    fireEvent.click(screen.getByRole('button', { name: /lịch trực & điểm danh/i }));

    await waitFor(() => {
      expect(screen.getByTestId('shift-roster-view')).toBeInTheDocument();
      expect(screen.getByTestId('btn-add-assignment')).toBeInTheDocument();
    });
  });

  it('toggles user account lock/unlock status via switch button', async () => {
    vi.mocked(protectedApi.patch).mockResolvedValueOnce({ data: { success: true } });
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /người dùng & sv/i })[0]);

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Văn Test')).toBeInTheDocument();
      expect(screen.getByRole('switch', { name: /khóa tài khoản nguyễn văn test/i })).toBeInTheDocument();
    });

    const userSwitch = screen.getByRole('switch', { name: /khóa tài khoản nguyễn văn test/i });
    fireEvent.click(userSwitch);

    await waitFor(() => {
      expect(vi.mocked(protectedApi.patch)).toHaveBeenCalledWith(
        '/api/v1/users/admin/15/status',
        null,
        expect.objectContaining({
          params: { active: false },
        })
      );
    });
  });

  it('creates a new moderator account via Moderator creation modal', async () => {
    vi.mocked(protectedApi.post).mockResolvedValueOnce({ data: { success: true } });
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /người dùng & sv/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /kiểm duyệt viên/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /kiểm duyệt viên/i }));

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /tạo tài khoản moderator/i })[0]).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole('button', { name: /tạo tài khoản moderator/i })[0]);

    await waitFor(() => {
      expect(screen.getByText('Tạo tài khoản Moderator mới')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/ví dụ: nguyễn văn a/i), { target: { value: 'Lê Moderator' } });
    fireEvent.change(screen.getByPlaceholderText(/mod\.ten@stu\.test/i), { target: { value: 'mod.le@stu.edu.vn' } });
    fireEvent.change(screen.getByPlaceholderText(/tối thiểu 8 ký tự/i), { target: { value: 'Moderator@2026' } });
    fireEvent.change(screen.getByPlaceholderText(/nhập 12 số cccd/i), { target: { value: '079201001234' } });
    fireEvent.change(screen.getByPlaceholderText(/địa chỉ thường trú ghi trên cccd/i), { target: { value: '180 Cao Lỗ, Quận 8, TP.HCM' } });

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận tạo Moderator' }));

    await waitFor(() => {
      expect(vi.mocked(protectedApi.post)).toHaveBeenCalledWith(
        '/api/v1/users/admin/moderators',
        expect.objectContaining({
          fullName: 'Lê Moderator',
          email: 'mod.le@stu.edu.vn',
          citizenId: '079201001234',
        })
      );
    });
  });

  it('creates a new fee package via package creation modal', async () => {
    vi.mocked(protectedApi.post).mockResolvedValueOnce({ data: { success: true } });
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /đơn & thanh toán/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cấu hình gói dịch vụ/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /cấu hình gói dịch vụ/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /thêm gói cước mới/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /thêm gói cước mới/i }));

    await waitFor(() => {
      expect(screen.getByText('Thêm gói cước dịch vụ mới')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/ví dụ: 3-day priority boost/i), { target: { value: 'Gói Sinh Viên VIP' } });
    fireEvent.change(screen.getByPlaceholderText(/ví dụ: 15000/i), { target: { value: '35000' } });
    fireEvent.change(screen.getByPlaceholderText(/^ví dụ: 3$/i), { target: { value: '14' } });

    fireEvent.click(screen.getByRole('button', { name: 'Tạo gói cước' }));

    await waitFor(() => {
      expect(vi.mocked(protectedApi.post)).toHaveBeenCalledWith(
        '/api/v1/billing/packages',
        expect.objectContaining({
          name: 'Gói Sinh Viên VIP',
          price: 35000,
          durationDays: 14,
        })
      );
    });
  });

  it('updates existing product category via Edit Category modal', async () => {
    vi.mocked(protectedApi.put).mockResolvedValueOnce({ data: { success: true } });
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /danh mục/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /danh mục sản phẩm STU/i })).toBeInTheDocument();
      expect(screen.getByText('Giáo trình & Sách học tập')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Chỉnh sửa' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /chỉnh sửa danh mục #1/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeInTheDocument();
    });

    const nameInput = screen.getByPlaceholderText(/ví dụ: đồ dùng học tập/i);
    fireEvent.change(nameInput, { target: { value: 'Giáo trình & Tài liệu ĐH STU' } });

    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => {
      expect(vi.mocked(protectedApi.put)).toHaveBeenCalledWith(
        '/api/v1/categories/1',
        expect.objectContaining({
          name: 'Giáo trình & Tài liệu ĐH STU',
        })
      );
    });
  });

  it('updates existing fee package via Edit Package modal', async () => {
    vi.mocked(protectedApi.put).mockResolvedValueOnce({ data: { success: true } });
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /đơn & thanh toán/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cấu hình gói dịch vụ/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /cấu hình gói dịch vụ/i }));

    await waitFor(() => {
      expect(screen.getByText('Đẩy tin 7 ngày')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Chỉnh sửa' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /chỉnh sửa gói #1/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeInTheDocument();
    });

    const priceInput = screen.getByPlaceholderText(/ví dụ: 15000/i);
    fireEvent.change(priceInput, { target: { value: '25000' } });

    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => {
      expect(vi.mocked(protectedApi.put)).toHaveBeenCalledWith(
        '/api/v1/billing/packages/1',
        expect.objectContaining({
          price: 25000,
        })
      );
    });
  });

  it('navigates through audit logs tab and its three subtabs', async () => {
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /nhật ký/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /nhật ký kiểm duyệt & hoạt động/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /danh sách tin đã phê duyệt/i })).toBeInTheDocument();
    });

    // Subtab 2: System moderation audit logs
    fireEvent.click(screen.getByRole('button', { name: /nhật ký kiểm duyệt hệ thống/i }));

    await waitFor(() => {
      expect(screen.getByText(/phê duyệt tin/i)).toBeInTheDocument();
      expect(screen.getByText('Mod #2')).toBeInTheDocument();
    });

    // Subtab 3: Account & admin audit logs
    fireEvent.click(screen.getByRole('button', { name: /nhật ký tài khoản & admin/i }));

    await waitFor(() => {
      expect(screen.getByText('Tạo Moderator')).toBeInTheDocument();
      expect(screen.getByText('admin@stu.edu.vn')).toBeInTheDocument();
    });
  });

  it('filters invoices by status in billing section', async () => {
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /đơn & thanh toán/i })[0]);

    await waitFor(() => {
      expect(screen.getByText('INV-STU-001')).toBeInTheDocument();
      expect(screen.getByText('INV-STU-002')).toBeInTheDocument();
    });

    // Filter by PAID
    fireEvent.click(screen.getByRole('button', { name: /đã thanh toán \(1\)/i }));

    await waitFor(() => {
      expect(screen.getByText('INV-STU-001')).toBeInTheDocument();
      expect(screen.queryByText('INV-STU-002')).not.toBeInTheDocument();
    });

    // Filter by PENDING
    fireEvent.click(screen.getByRole('button', { name: /chờ thanh toán \(1\)/i }));

    await waitFor(() => {
      expect(screen.getByText('INV-STU-002')).toBeInTheDocument();
      expect(screen.queryByText('INV-STU-001')).not.toBeInTheDocument();
    });
  });

  it('survives gracefully when backend APIs fail with network error', async () => {
    vi.mocked(protectedApi.get).mockRejectedValue(new Error('Network error 500'));
    renderAdmin();

    // Does not crash
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /trang quản trị stu marketplace/i })).toBeInTheDocument();
    });
  });

  it('creates a new product category via Add Category modal and shows feedback notice', async () => {
    vi.mocked(protectedApi.post).mockResolvedValueOnce({ data: { success: true } });
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /danh mục/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /danh mục sản phẩm STU/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /thêm danh mục mới/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /thêm danh mục mới/i }));

    await waitFor(() => {
      expect(screen.getByText('Tạo danh mục sản phẩm mới')).toBeInTheDocument();
    });

    const nameInput = screen.getByPlaceholderText(/ví dụ: đồ dùng học tập & giáo trình/i);
    fireEvent.change(nameInput, { target: { value: 'Dụng cụ vẽ & Kiến trúc STU' } });

    const submitBtn = screen.getByRole('button', { name: 'Tạo danh mục' });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(vi.mocked(protectedApi.post)).toHaveBeenCalledWith(
        '/api/v1/categories',
        expect.objectContaining({
          name: 'Dụng cụ vẽ & Kiến trúc STU',
          slug: 'dung-cu-ve-kien-truc-stu',
          isActive: true,
        })
      );
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText(/đã tạo danh mục sản phẩm mới "dụng cụ vẽ & kiến trúc stu" thành công\./i)).toBeInTheDocument();
    });
  });

  it('fetches listing details on-demand when clicking external listing ID from invoice row', async () => {
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /đơn & thanh toán/i })[0]);

    await waitFor(() => {
      expect(screen.getByText('Tin #102 →')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Tin #102 →'));

    await waitFor(() => {
      expect(vi.mocked(protectedApi.get)).toHaveBeenCalledWith('/api/v1/listings/102');
      expect(screen.getByRole('heading', { name: /chi tiết tin/i })).toBeInTheDocument();
      expect(screen.getByText('Bàn phím cơ DareU EK87')).toBeInTheDocument();
      expect(screen.getByText('350.000 ₫')).toBeInTheDocument();
    });
  });

  it('dismisses notification banner when clicking close button', async () => {
    vi.mocked(protectedApi.patch).mockResolvedValueOnce({ data: { success: true } });
    renderAdmin();

    fireEvent.click(screen.getAllByRole('button', { name: /danh mục/i })[0]);

    await waitFor(() => {
      expect(screen.getByRole('switch', { name: /ẩn danh mục giáo trình/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('switch', { name: /ẩn danh mục giáo trình/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Đóng thông báo' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }));

    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
  });

  it('closes modal dialog and mobile drawer when user presses Escape key', async () => {
    renderAdmin();

    // 1. Open Add Category modal and verify Escape closes it
    fireEvent.click(screen.getAllByRole('button', { name: /danh mục/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /thêm danh mục/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /thêm danh mục/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-labelledby', 'category-title');
    expect(document.getElementById('category-title')).toBeInTheDocument();

    // Press Escape
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 2. Open Mobile Drawer and verify Escape closes it
    const menuBtn = screen.getByRole('button', { name: 'Mở menu' });
    fireEvent.click(menuBtn);
    const sidebar = document.querySelector('.admin-sidebar');
    expect(sidebar).toHaveClass('mobile-open');

    // Press Escape
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(sidebar).not.toHaveClass('mobile-open');
  });

  it('ensures all modal dialogs conform to WAI-ARIA accessibility with aria-labelledby matching heading id', async () => {
    renderAdmin();

    // Check Moderator creation modal accessibility
    fireEvent.click(screen.getAllByRole('button', { name: /người dùng & sv/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /kiểm duyệt viên/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /kiểm duyệt viên/i }));
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /tạo tài khoản moderator/i })[0]).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByRole('button', { name: /tạo tài khoản moderator/i })[0]);

    const modDialog = await screen.findByRole('dialog');
    expect(modDialog).toHaveAttribute('aria-labelledby', 'mod-title');
    expect(document.getElementById('mod-title')).toHaveTextContent('Tạo tài khoản Moderator mới');

    // Close with Escape
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Check Listing detail accessibility from invoice row
    fireEvent.click(screen.getAllByRole('button', { name: /đơn & thanh toán/i })[0]);
    await waitFor(() => {
      expect(screen.getByText('Tin #102 →')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Tin #102 →'));
    const listingDialog = await screen.findByRole('dialog');
    expect(listingDialog).toHaveAttribute('aria-labelledby', 'listing-detail-title');
    expect(document.getElementById('listing-detail-title')).toHaveTextContent('Chi tiết tin #102');

    // Close with Escape
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
