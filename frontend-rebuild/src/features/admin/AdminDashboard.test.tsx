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
const fail = () => Promise.reject(new Error('Máy chủ thống kê đang lỗi'));
const admin = { id: 1, fullName: 'Admin STU', email: 'admin@stu.edu.vn', roles: ['ADMIN'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED' };
const student = { id: 5, fullName: 'Trần Văn Sinh Viên', email: 'sv@stu.edu.vn', studentCode: 'DH52100005', roles: ['STUDENT'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED' };
const locked = { id: 6, fullName: 'Lê Khoá', email: 'lk@stu.edu.vn', roles: ['STUDENT'], accountStatus: 'LOCKED', verificationStatus: 'VERIFIED' };
const gone = { id: 7, fullName: 'Bùi Ngừng', email: 'bn@stu.edu.vn', roles: ['STUDENT'], accountStatus: 'DELETED', verificationStatus: 'VERIFIED' };
const moderator = { id: 11, fullName: 'Minh Kiểm', email: 'mk@stu.edu.vn', roles: ['MODERATOR'], accountStatus: 'ACTIVE' };
const now = new Date();
const today = now.toISOString();
const longAgo = new Date(now.getTime() - 40 * 86_400_000).toISOString();
const listing = (id: number, title: string, status: string) => ({ id, sellerId: 5, title, price: 45000, status, category: { id: 1, name: 'Giáo trình' }, images: [], createdAt: today });
const published = [listing(101, 'Giáo trình Giải tích', 'PUBLISHED'), listing(102, 'Máy tính Casio', 'PUBLISHED')];
const listingStats = (days: number) => ({
  days,
  byStatus: { PUBLISHED: 2, PENDING_REVIEW: 1, SOLD: 0, HIDDEN: 0, REJECTED: 0, DRAFT: 0, PENDING_PAYMENT: 0, REMOVED: 0 },
  byCategory: [{ categoryId: 1, name: 'Giáo trình', active: true, count: 2 }],
  bySeller: [{ sellerId: 5, count: 3 }],
  daily: [],
  byModerator: [{ moderatorId: 11, reviewed: 4, lastReviewedAt: today }],
  approvalByCategory: [],
});
const reportStats = (days: number) => ({ days, byStatus: { PENDING: 2, INVESTIGATING: 0, RESOLVED: 1, DISMISSED: 0 }, daily: [], byModerator: [{ moderatorId: 11, resolved: 1, lastResolvedAt: today }] });

function mockBackend(overrides: Record<string, (params: any) => Promise<unknown>> = {}) {
  vi.mocked(protectedApi.get).mockImplementation(((url: string, config?: { params?: any }) => {
    const params = config?.params || {};
    if (overrides[url]) return overrides[url](params);
    switch (url) {
      case '/api/v1/users/admin/users': return ok([admin, student, locked, gone, moderator]);
      case '/api/v1/users/admin/staff': return ok([admin, moderator]);
      case '/api/v1/categories': return ok([{ id: 1, name: 'Giáo trình', slug: 'giao-trinh', parentId: null, isActive: true }]);
      case '/api/v1/invoices': return ok({ content: [
        { id: 9, invoiceCode: 'INV-001', userId: 5, packageId: 1, packageName: 'Đẩy tin 3 ngày', amount: 15000, status: 'PAID', createdAt: today, paidAt: today },
        { id: 10, invoiceCode: 'INV-002', userId: 5, packageId: 1, packageName: 'Đẩy tin 3 ngày', amount: 15000, status: 'PENDING', createdAt: today },
        { id: 8, invoiceCode: 'INV-OLD', userId: 5, packageId: 1, packageName: 'Đẩy tin 3 ngày', amount: 30000, status: 'PAID', createdAt: longAgo, paidAt: longAgo },
      ] });
      case '/api/v1/billing/packages/all': return ok({ content: [{ id: 1, packageCode: 'BOOST_3D', name: 'Đẩy tin 3 ngày', price: 15000, durationDays: 3, isActive: true }] });
      case '/api/v1/listings/admin/stats': return ok(listingStats(params.days));
      case '/api/v1/moderation/reports/stats': return ok(reportStats(params.days));
      case '/api/v1/users/admin/audit-logs': return ok([{ id: 1, actorId: 1, targetUserId: 6, actionType: 'LOCK_ACCOUNT', details: 'Spam', createdAt: today }]);
      case '/api/v1/moderation/audit-logs': return ok({ content: [{ id: 2, moderatorId: 11, actionType: 'RESOLVE_REPORT', targetType: 'REPORT', targetId: 8, reason: 'Đã xử lý', createdAt: today }] });
      case '/api/v1/listings/admin/moderation-logs': return ok({ content: [{ id: 3, listingId: 101, listingTitle: 'Giáo trình Giải tích', fromStatus: 'PUBLISHED', toStatus: 'REJECTED', actorId: 1, reason: 'Hàng cấm', createdAt: today }] });
      case '/api/v1/interactions/listing-stats': return ok([{ listingId: 101, views: 9 }]);
      case '/api/v1/listings': {
        const rows = params.status ? published.filter((l) => l.status === params.status) : [...published, listing(103, 'Bàn học cũ', 'SOLD')];
        return ok({ content: rows, page: params.page ?? 0, size: params.size ?? 10, totalElements: rows.length, totalPages: 1 });
      }
      default: return ok([]);
    }
  }) as any);
}

const renderAdmin = (path = '/admin') => render(<MemoryRouter initialEntries={[path]}><AdminDashboardPage /></MemoryRouter>);
const finalNumber = (el: Element) => el.querySelector('strong .sr-only')?.textContent;
const bodyRows = (table: HTMLElement) => within(table).getAllByRole('row').length - 1;

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.scrollTo = vi.fn() as any;
    mockSession = { status: 'authenticated', user: admin, retry: vi.fn() };
    mockBackend();
    vi.mocked(protectedApi.put).mockImplementation(((_: string, body: unknown) => ok(body)) as any);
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

  it('shows overview tiles from real data: paid invoices by paidAt in range, students only', async () => {
    renderAdmin();
    expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeInTheDocument();
    const revenue = await screen.findByRole('link', { name: /doanh thu/i });
    await waitFor(() => expect(finalNumber(revenue)).toMatch(/15\.000/)); // hoá đơn 40 ngày trước không tính
    expect(finalNumber(screen.getByRole('link', { name: /người dùng hoạt động/i }))).toBe('1');
    expect(screen.getByRole('link', { name: /người dùng hoạt động/i })).toHaveTextContent('/3');
    expect(finalNumber(screen.getByRole('link', { name: /tin đang hiển thị/i }))).toBe('2');
    expect(screen.getByRole('link', { name: /hoá đơn đã trả/i })).toHaveTextContent('/2');
    expect(protectedApi.get).toHaveBeenCalledWith('/api/v1/listings/admin/stats', { params: { days: 14 } });
  });

  it.each([
    [/người dùng hoạt động/i, '?tab=users&status=ACTIVE', 'Người dùng'],
    [/tin đang hiển thị/i, '?tab=listings&status=PUBLISHED', 'Tin đăng'],
    [/hoá đơn đã trả/i, '?tab=billing&status=PAID&days=14', 'Hoá đơn'],
  ])('tile %s opens %s with as many rows as the tile shows', async (name, href, screenName) => {
    renderAdmin();
    const tile = await screen.findByRole('link', { name });
    await waitFor(() => expect(finalNumber(tile)).toMatch(/^\d+$/));
    const shown = Number(finalNumber(tile));
    expect(tile).toHaveAttribute('href', `/admin${href}`);
    fireEvent.click(tile);
    expect(await screen.findByRole('heading', { level: 1, name: screenName })).toBeInTheDocument();
    const table = await screen.findByRole('table');
    await waitFor(() => expect(bodyRows(table)).toBe(shown));
  });

  it('changing the range refetches stats for that range and keeps it in the URL', async () => {
    renderAdmin();
    const pick = await screen.findByRole('combobox', { name: /thời gian/i });
    fireEvent.change(pick, { target: { value: '30' } });
    await waitFor(() => expect(protectedApi.get).toHaveBeenCalledWith('/api/v1/listings/admin/stats', { params: { days: 30 } }));
    expect(protectedApi.get).toHaveBeenCalledWith('/api/v1/moderation/reports/stats', { params: { days: 30 } });
    expect(await screen.findByRole('link', { name: /hoá đơn đã trả/i })).toHaveAttribute('href', '/admin?tab=billing&status=PAID&days=30');
  });

  it('a failing API only breaks its own blocks, with retry, never a fake 0', async () => {
    mockBackend({ '/api/v1/listings/admin/stats': fail });
    renderAdmin();
    const tile = (await screen.findByText('Tin đang hiển thị')).closest('.adm-tile') as HTMLElement;
    await waitFor(() => expect(within(tile).getByRole('alert')).toHaveTextContent('Máy chủ thống kê đang lỗi'));
    expect(tile.querySelector('strong')).toBeNull();
    // Các ô khác vẫn đúng số
    await waitFor(() => expect(finalNumber(screen.getByRole('link', { name: /doanh thu/i }))).toMatch(/15\.000/));
    expect(finalNumber(screen.getByRole('link', { name: /người dùng hoạt động/i }))).toBe('1');
    const activity = screen.getByRole('heading', { name: 'Hoạt động gần đây' }).closest('section') as HTMLElement;
    expect(within(activity).queryByRole('alert')).not.toBeInTheDocument();

    mockBackend();
    fireEvent.click(within(tile).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('link', { name: /tin đang hiển thị/i })).toBeInTheDocument();
  });

  it('report stats failing only breaks the blocks that need them', async () => {
    mockBackend({ '/api/v1/moderation/reports/stats': fail });
    renderAdmin();
    const box = (title: string) => screen.getByRole('heading', { name: title }).closest('section') as HTMLElement;
    await waitFor(() => expect(within(box('Kiểm duyệt viên xử lý nhiều nhất')).getByRole('alert')).toBeInTheDocument());
    expect(within(box('Hàng chờ kiểm duyệt')).getByRole('alert')).toBeInTheDocument();
    expect(within(box('Người bán đăng nhiều nhất')).getByText('Trần Văn Sinh Viên')).toBeInTheDocument();
    expect(within(box('Người bán đăng nhiều nhất')).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens the section from the URL tab', async () => {
    renderAdmin('/admin?tab=billing');
    expect(await screen.findByRole('heading', { level: 1, name: 'Hoá đơn' })).toBeInTheDocument();
    expect(await screen.findByText('INV-001')).toBeInTheDocument();
    expect(screen.getAllByText('Trần Văn Sinh Viên').length).toBeGreaterThan(0); // tên người mua thay cho #id
  });

  it('lets each admin customise theme, sidebar and landing page, saved per admin', async () => {
    const { unmount } = renderAdmin('/admin?tab=appearance');
    expect(await screen.findByRole('heading', { level: 1, name: 'Giao diện' })).toBeInTheDocument();
    const sidebar = screen.getByRole('complementary');
    expect(within(sidebar).getByRole('button', { name: 'Người dùng' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Tối' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Xanh lá' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Hiện Người dùng trên thanh bên' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Trang mở đầu' }), { target: { value: 'billing' } });
    expect(document.documentElement.dataset.admTheme).toBe('dark');
    expect(document.documentElement.dataset.admAccent).toBe('green');
    expect(within(sidebar).queryByRole('button', { name: 'Người dùng' })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: /Hiện Tổng quan/ })).not.toBeInTheDocument(); // Tổng quan không ẩn được
    await waitFor(() => expect(protectedApi.put).toHaveBeenLastCalledWith('/api/v1/users/me/ui-prefs',
      expect.objectContaining({ theme: 'dark', accent: 'green', hidden: ['users'], home: 'billing' }), { params: { area: 'admin' } }), { timeout: 2000 });
    unmount();
    expect(document.documentElement.dataset.admTheme).toBeUndefined(); // rời admin thì bỏ giao diện admin

    renderAdmin(); // không có ?tab= → mở trang mở đầu đã chọn, tuỳ chỉnh còn nguyên
    expect(await screen.findByRole('heading', { level: 1, name: 'Hoá đơn' })).toBeInTheDocument();
    expect(document.documentElement.dataset.admTheme).toBe('dark');
    expect(within(screen.getByRole('complementary')).queryByRole('button', { name: 'Người dùng' })).not.toBeInTheDocument();
  });

  it('loads appearance saved on another device, including prefs saved before the new screens existed', async () => {
    const oldOrder = ['overview', 'users', 'categories', 'billing', 'audit-logs', 'cleanup', 'languages', 'appearance'];
    mockBackend({ '/api/v1/users/me/ui-prefs': () => ok({ theme: 'dark', accent: 'rose', order: oldOrder, hidden: ['categories'], home: 'audit-logs' }) });
    renderAdmin();
    await waitFor(() => expect(document.documentElement.dataset.admTheme).toBe('dark'));
    expect(document.documentElement.dataset.admAccent).toBe('rose');
    const sidebar = screen.getByRole('complementary');
    expect(within(sidebar).queryByRole('button', { name: 'Danh mục' })).not.toBeInTheDocument();
    for (const name of ['Kiểm duyệt viên', 'Tin đăng', 'Gói đẩy tin']) expect(within(sidebar).getByRole('button', { name })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Nhật ký' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('stu_admin_prefs_1')!)).toMatchObject({ theme: 'dark', home: 'audit-logs' });
    expect(protectedApi.put).not.toHaveBeenCalled(); // chỉ tải về, không ghi ngược
  });

  it('locks a student with a required reason and a temporary/permanent choice', async () => {
    vi.mocked(protectedApi.patch).mockImplementation((() => ok({ ...student, accountStatus: 'LOCKED' })) as any);
    renderAdmin('/admin?tab=users');
    fireEvent.click(await screen.findByRole('button', { name: /^khóa trần văn sinh viên/i }));
    const dialog = screen.getByRole('dialog', { name: /khoá tài khoản trần văn sinh viên/i });
    const confirm = within(dialog).getByRole('button', { name: 'Khóa' });
    expect(confirm).toBeDisabled(); // chưa có lý do
    fireEvent.change(within(dialog).getByLabelText(/lý do/i), { target: { value: 'Spam' } });
    fireEvent.click(within(dialog).getByRole('radio', { name: /vĩnh viễn/i }));
    fireEvent.click(confirm);

    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith(
      '/api/v1/users/admin/5/status', null, { params: { active: false, reason: 'Spam', permanent: true } },
    ));
    expect(await screen.findByRole('button', { name: /mở khóa trần văn sinh viên/i })).toBeInTheDocument();
    // Chỉ sinh viên: admin và kiểm duyệt viên không có ở đây; tài khoản tự ngừng dùng chỉ có nút Chi tiết.
    expect(screen.queryByText('Admin STU')).not.toBeInTheDocument();
    expect(screen.queryByText('Minh Kiểm')).not.toBeInTheDocument();
    const goneRow = screen.getByText('Bùi Ngừng').closest('tr') as HTMLElement;
    expect(within(goneRow).getByText('Tự ngừng dùng')).toBeInTheDocument();
    expect(within(goneRow).getAllByRole('button').map((b) => b.textContent)).toEqual(['Chi tiết']);
  });

  it('opens a user detail drawer with the citizen ID masked', async () => {
    mockBackend({ '/api/v1/users/admin/users': () => ok([{ ...student, citizenId: '079201001234' }]) });
    renderAdmin('/admin?tab=users');
    fireEvent.click(await screen.findByRole('button', { name: /xem chi tiết trần văn sinh viên/i }));
    const drawer = screen.getByRole('dialog', { name: 'Chi tiết người dùng' });
    expect(within(drawer).getByText('••••••••1234')).toBeInTheDocument();
    expect(within(drawer).queryByText('079201001234')).not.toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('button', { name: 'Khóa tài khoản' }));
    expect(screen.getByRole('dialog', { name: /khoá tài khoản trần văn sinh viên/i })).toBeInTheDocument();
  });

  it('turns a moderator off only after warning that the whole account is locked', async () => {
    vi.mocked(protectedApi.patch).mockImplementation((() => ok({ ...moderator, accountStatus: 'LOCKED' })) as any);
    renderAdmin('/admin?tab=staff');
    const row = (await screen.findByText('Minh Kiểm')).closest('tr') as HTMLElement;
    expect(screen.queryByText('Admin STU')).not.toBeInTheDocument(); // chỉ MODERATOR
    await waitFor(() => expect(within(row).getByText('5')).toBeInTheDocument()); // 4 lượt duyệt tin + 1 báo cáo
    fireEvent.click(within(row).getByRole('switch', { name: 'Quyền kiểm duyệt của Minh Kiểm' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/không đăng nhập được/);
    expect(protectedApi.patch).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tắt và khoá' }));
    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith('/api/v1/users/admin/11/status', null, { params: { active: false, reason: expect.any(String) } }));
    expect(await within(row).findByRole('switch', { name: 'Quyền kiểm duyệt của Minh Kiểm' })).toHaveAttribute('aria-checked', 'false');
  });

  it('lists every listing for staff and takes one down with a required reason', async () => {
    vi.mocked(protectedApi.patch).mockReturnValue(ok(null) as any);
    renderAdmin('/admin?tab=listings');
    expect(await screen.findByText('Bàn học cũ')).toBeInTheDocument();
    expect(protectedApi.get).toHaveBeenCalledWith('/api/v1/listings', expect.objectContaining({ params: expect.objectContaining({ allStatuses: true }) }));
    const row = screen.getByText('Giáo trình Giải tích').closest('tr') as HTMLElement;
    await waitFor(() => expect(within(row).getByText('9')).toBeInTheDocument()); // lượt xem
    expect(within(screen.getByText('Bàn học cũ').closest('tr') as HTMLElement).queryByRole('button')).not.toBeInTheDocument(); // đã bán: không gỡ
    fireEvent.click(within(row).getByRole('button', { name: 'Gỡ tin Giáo trình Giải tích' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Gỡ tin' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/lý do/i), { target: { value: 'Hàng cấm' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Gỡ tin' }));
    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith('/api/v1/listings/101/moderate', { status: 'REJECTED', reason: 'Hàng cấm' }));
  });

  it('merges account, moderation and listing logs with Vietnamese action names and people names', async () => {
    renderAdmin('/admin?tab=audit-logs');
    expect(await screen.findByText('Khoá tài khoản')).toBeInTheDocument();
    expect(screen.getByText('Giải quyết báo cáo')).toBeInTheDocument();
    expect(screen.getByText('Gỡ tin')).toBeInTheDocument();
    expect(screen.getByText('Lê Khoá')).toBeInTheDocument();
    expect(screen.getByText('Minh Kiểm')).toBeInTheDocument();
    expect(screen.queryByText(/RESOLVE_REPORT|LOCK_ACCOUNT/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /duyệt tin/i }));
    expect(bodyRows(screen.getByRole('table'))).toBe(1);
  });

  it('quick search suggests a student and opens Users with that keyword', async () => {
    renderAdmin();
    await screen.findByRole('link', { name: /người dùng hoạt động/i });
    fireEvent.change(screen.getByRole('combobox', { name: /tìm người dùng, tin đăng, hoá đơn/i }), { target: { value: 'sinh vien' } });
    fireEvent.click(await screen.findByRole('option', { name: /trần văn sinh viên/i }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Người dùng' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: /tìm tên, email, mssv/i })).toHaveValue('Trần Văn Sinh Viên');
    expect(bodyRows(await screen.findByRole('table'))).toBe(1);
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
    renderAdmin('/admin?tab=packages');
    fireEvent.click(await screen.findByRole('button', { name: 'Thêm gói cước' }));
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

  it('cleans up only after confirmation and toggles the daily run', async () => {
    const base = vi.mocked(protectedApi.get).getMockImplementation()!;
    vi.mocked(protectedApi.get).mockImplementation(((url: string, ...rest: any[]) => url === '/api/v1/users/admin/cleanup'
      ? ok({ autoEnabled: false, cron: '0 0 2 * * *', nextRun: '2026-12-23T02:00:00', users: [{ id: 7, fullName: 'Lê Tuấn', email: 'lt@stu.edu.vn', lockedAt: '2026-10-01T00:00:00' }], listings: [{ id: 50, title: 'Quạt cũ', sellerId: 5, hiddenAt: '2026-10-02T00:00:00' }] })
      : (base as any)(url, ...rest)) as any);
    vi.mocked(protectedApi.post).mockReturnValue(ok({ users: 1, listings: 1, failed: 0 }) as any);
    vi.mocked(protectedApi.put).mockReturnValue(ok(null) as any);
    renderAdmin('/admin?tab=cleanup');

    expect(await screen.findByText('Lê Tuấn')).toBeInTheDocument();
    expect(screen.getByText('Quạt cũ')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dọn ngay' }));
    expect(protectedApi.post).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xoá vĩnh viễn' }));
    expect(await screen.findByText('Đã xoá 1 tài khoản, 1 tin đăng.')).toBeInTheDocument();

    await waitFor(() => expect(screen.getByLabelText('Giờ tự động dọn')).toHaveValue('02:00'));
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
    const pick = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    const saved = (enabled: boolean, cron: string) => waitFor(() => {
      expect(protectedApi.put).toHaveBeenLastCalledWith('/api/v1/users/admin/cleanup/auto', undefined, { params: { enabled, cron } });
      expect(screen.getByRole('switch', { name: 'Tự động dọn theo lịch' })).toBeEnabled();
    });
    expect(screen.queryByLabelText('Tháng tự động dọn')).not.toBeInTheDocument(); // hằng ngày: không chọn ngày/tháng
    expect(screen.queryByLabelText('Ngày tự động dọn')).not.toBeInTheDocument();
    pick('Tần suất tự động dọn', 'yearly');
    pick('Tháng tự động dọn', '12');
    pick('Ngày tự động dọn', '31');
    pick('Giờ tự động dọn', '14:30');
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await saved(false, '0 30 14 31 12 *');
    pick('Tháng tự động dọn', '2'); // không có ngày 31/2 nên chuyển sang ngày cuối tháng
    fireEvent.click(screen.getByRole('switch', { name: 'Tự động dọn theo lịch' }));
    await saved(true, '0 30 14 L 2 *');
    pick('Tần suất tự động dọn', 'weekly'); // hằng tuần: bỏ tháng, chỉ chọn thứ
    expect(screen.queryByLabelText('Tháng tự động dọn')).not.toBeInTheDocument();
    pick('Ngày tự động dọn', 'TUE');
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await saved(false, '0 30 14 * * TUE');
    pick('Tần suất tự động dọn', 'monthly'); // hằng tháng: chỉ ngày 1–28 hoặc cuối tháng
    expect(screen.queryByRole('option', { name: 'Ngày 29' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await saved(false, '0 30 14 1 * *');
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
