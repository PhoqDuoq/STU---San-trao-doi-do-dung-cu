import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminDashboardPage } from './AdminDashboard';
import { toSlug } from './panels/CategoriesPanel';
import { extractList } from './useAdminData';
import { protectedApi } from '@/features/session/client';

let mockSession: any;
vi.mock('@/features/session/Session', () => ({ useSession: () => mockSession }));
vi.mock('@/features/session/client', () => ({
  clearSession: vi.fn(),
  sessionGeneration: vi.fn(() => 1),
  protectedApi: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  publicApi: { get: vi.fn() },
}));

const ok = (data: unknown) => Promise.resolve({ data: { success: true, data } });
const admin = { id: 1, fullName: 'Admin STU', email: 'admin@stu.edu.vn', roles: ['ADMIN'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED' };
const student = { id: 5, fullName: 'Trần Văn Sinh Viên', email: 'sv@stu.edu.vn', studentCode: 'DH52100005', roles: ['STUDENT'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED' };
const today = new Date().toISOString();

function mockBackend() {
  vi.mocked(protectedApi.get).mockImplementation(((url: string) => {
    switch (url) {
      case '/api/v1/users/admin/users': return ok([admin, student]);
      case '/api/v1/categories': return ok([{ id: 1, name: 'Giáo trình', slug: 'giao-trinh', parentId: null, isActive: true }]);
      case '/api/v1/invoices': return ok({ content: [
        { id: 9, invoiceCode: 'INV-001', userId: 5, packageId: 1, packageName: 'Đẩy tin 3 ngày', amount: 15000, status: 'PAID', createdAt: today, paidAt: today },
        { id: 10, invoiceCode: 'INV-002', userId: 5, packageId: 1, packageName: 'Đẩy tin 3 ngày', amount: 15000, status: 'PENDING', createdAt: today },
      ] });
      case '/api/v1/billing/packages/all': return ok({ content: [{ id: 1, packageCode: 'BOOST_3D', name: 'Đẩy tin 3 ngày', price: 15000, durationDays: 3, isActive: true }] });
      case '/api/v1/listings': return ok({ content: [], totalElements: 42 });
      default: return ok([]);
    }
  }) as any);
}

const renderAdmin = (path = '/admin') => render(<MemoryRouter initialEntries={[path]}><AdminDashboardPage /></MemoryRouter>);

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn() as any;
    mockSession = { status: 'authenticated', user: admin, retry: vi.fn() };
    mockBackend();
  });

  it('blocks guests and non-admin roles', () => {
    mockSession = { status: 'guest', user: null };
    const { unmount } = renderAdmin();
    expect(screen.getByRole('link', { name: /đăng nhập để tiếp tục/i })).toHaveAttribute('href', '/login?redirect=%2Fadmin');
    unmount();

    mockSession = { status: 'authenticated', user: { ...student, roles: ['MODERATOR'] } };
    renderAdmin();
    expect(screen.getByText(/bạn cần đăng nhập bằng tài khoản admin/i)).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(protectedApi.get).not.toHaveBeenCalled();
  });

  it('shows overview KPIs, counting only paid invoices as revenue', async () => {
    renderAdmin();
    const kpi = await screen.findByRole('button', { name: /doanh thu/i });
    await waitFor(() => expect(within(kpi).getByText(/15\.000/)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /tin đang hiển thị/i })).toHaveTextContent('42');
  });

  it('opens the section from the URL tab', async () => {
    renderAdmin('/admin?tab=billing');
    expect(await screen.findByRole('heading', { name: 'Thanh toán & Gói cước' })).toBeInTheDocument();
    expect(await screen.findByText('INV-001')).toBeInTheDocument();
  });

  it('locks a user with a reason through the identity endpoint', async () => {
    vi.mocked(protectedApi.patch).mockImplementation((() => ok({ ...student, accountStatus: 'LOCKED' })) as any);
    renderAdmin('/admin?tab=users');
    fireEvent.click(await screen.findByRole('button', { name: /khóa trần văn sinh viên/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/lý do/i), { target: { value: 'Spam' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Khóa' }));

    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith(
      '/api/v1/users/admin/5/status', null, { params: { active: false, reason: 'Spam' } },
    ));
    expect(await screen.findByRole('button', { name: /mở khóa trần văn sinh viên/i })).toBeInTheDocument();
    // Admin rows never get a lock button.
    expect(screen.queryByRole('button', { name: /khóa admin stu/i })).not.toBeInTheDocument();
  });

  it('opens a user detail drawer with the citizen ID masked', async () => {
    vi.mocked(protectedApi.get).mockImplementation(((url: string) => url === '/api/v1/users/admin/users'
      ? ok([{ ...student, citizenId: '079201001234' }]) : ok([])) as any);
    renderAdmin('/admin?tab=users');
    fireEvent.click(await screen.findByRole('button', { name: /xem chi tiết trần văn sinh viên/i }));
    const drawer = screen.getByRole('dialog', { name: 'Chi tiết người dùng' });
    expect(within(drawer).getByText('••••••••1234')).toBeInTheDocument();
    expect(within(drawer).queryByText('079201001234')).not.toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Khóa tài khoản' }));
    expect(screen.getByRole('dialog', { name: 'Khóa tài khoản' })).toBeInTheDocument();
  });

  it('toggles category visibility through the status endpoint', async () => {
    vi.mocked(protectedApi.patch).mockImplementation((() => ok({ id: 1, name: 'Giáo trình', slug: 'giao-trinh', isActive: false })) as any);
    renderAdmin('/admin?tab=categories');
    fireEvent.click(await screen.findByRole('switch', { name: /ẩn danh mục giáo trình/i }));
    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith('/api/v1/categories/1/status', null, { params: { active: false } }));
    expect(await screen.findByRole('switch', { name: /hiện danh mục giáo trình/i })).toHaveAttribute('aria-checked', 'false');
  });

  it('validates and creates a fee package', async () => {
    vi.mocked(protectedApi.post).mockImplementation(((_: string, body: any) => ok({ id: 2, ...body })) as any);
    renderAdmin('/admin?tab=billing');
    fireEvent.click(await screen.findByRole('tab', { name: /gói dịch vụ/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm gói cước' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/mã gói/i), { target: { value: 'boost_3d' } });
    fireEvent.change(within(dialog).getByLabelText(/tên gói/i), { target: { value: 'Trùng mã' } });
    fireEvent.change(within(dialog).getByLabelText(/giá/i), { target: { value: '20000' } });
    fireEvent.change(within(dialog).getByLabelText(/thời hạn/i), { target: { value: '7' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(await within(dialog).findByText('Mã gói đã tồn tại.')).toBeInTheDocument();
    expect(protectedApi.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/mã gói/i), { target: { value: 'boost_7d' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(protectedApi.post).toHaveBeenCalledWith('/api/v1/billing/packages', expect.objectContaining({
      packageCode: 'BOOST_7D', price: 20000, durationDays: 7, isActive: true,
    })));
  });
});

describe('admin helpers', () => {
  it('builds ASCII slugs from Vietnamese names', () => {
    expect(toSlug('Đồ dùng  Học tập!')).toBe('do-dung-hoc-tap');
  });
  it('reads both plain arrays and paged responses', () => {
    expect(extractList([1])).toEqual([1]);
    expect(extractList({ content: [2] })).toEqual([2]);
    expect(extractList(null)).toEqual([]);
  });
});
