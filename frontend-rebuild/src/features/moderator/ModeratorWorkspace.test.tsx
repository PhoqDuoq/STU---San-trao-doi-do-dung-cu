import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { protectedApi } from '@/features/session/client';
import { ModeratorWorkspace } from './ModeratorWorkspace';
import { cleanPrefs, moveBlock } from './moderatorPrefs';
import { pickCurrent, shortcutAllowed } from './panels/SplitView';
import { measuresFor, toCases } from './panels/ReportsPanel';
import { dailySeries, rankCategories } from './panels/Overview';
import { scanWords } from './panels/ListingsReview';
import type { Deal, ReportItem } from './types';

let mockSession: any;
vi.mock('@/features/session/Session', () => ({ useSession: () => mockSession }));
vi.mock('@/features/session/client', () => ({
  clearSession: vi.fn(),
  sessionGeneration: vi.fn(() => 1),
  protectedApi: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  publicApi: { get: vi.fn() },
}));

const ok = (data: unknown) => Promise.resolve({ data: { success: true, data } });
const httpError = (status: number, message = 'Lỗi máy chủ') => {
  const err = new AxiosError(message, String(status), undefined, undefined, {
    status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: { success: false, message },
  });
  return Promise.reject(err);
};
const networkError = () => Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK'));

const now = Date.now();
const ago = (h: number) => new Date(now - h * 36e5).toISOString();
const mod = { id: 11, fullName: 'Minh Kiểm', email: 'mk@stu.edu.vn', roles: ['MODERATOR'], accountStatus: 'ACTIVE' };
const seller = { id: 5, fullName: 'Trần Văn Bán', email: 'ban@stu.edu.vn', studentCode: 'DH52100005', roles: ['STUDENT'], accountStatus: 'ACTIVE' };
const buyer = { id: 6, fullName: 'Lê Thị Mua', email: 'mua@stu.edu.vn', roles: ['STUDENT'], accountStatus: 'ACTIVE' };
const listing = (id: number, title: string, hoursAgo: number, extra: object = {}) => ({
  id, sellerId: 5, title, description: `Mô tả ${title}`, price: 100000, status: 'PENDING_REVIEW', itemCondition: 'USED',
  category: { id: 1, name: 'Giáo trình' }, images: [], createdAt: ago(hoursAgo), ...extra,
});
let pending: any[];
const report = (id: number, extra: Partial<ReportItem> = {}): ReportItem => ({
  id, reporterId: 6, targetType: 'USER', targetId: 5, reason: 'SPAM', details: 'Spam liên tục', status: 'PENDING', createdAt: ago(30), ...extra,
});
const deal = (id: number, extra: Partial<Deal> = {}): Deal => ({
  id, transactionCode: `TX-${id}`, listingId: 300, buyerId: 6, sellerId: 5, agreedPrice: 250000, meetingLocation: 'Sảnh A', status: 'DISPUTED',
  createdAt: ago(80), updatedAt: ago(5),
  timeline: [
    { id: 1, status: 'REQUESTED', actorId: 6, createdAt: ago(80) },
    { id: 2, status: 'DISPUTED', actorId: 6, note: 'Dispute: Hàng không đúng mô tả', createdAt: ago(5) },
  ], ...extra,
});
let reports: ReportItem[];
let disputes: Deal[];
let closedDeals: Deal[];
let keywords: any[];
let serverPrefs: Record<string, unknown>;
const listingStats = (days: number) => ({
  days, byStatus: { PENDING_REVIEW: 120, PUBLISHED: 40, REJECTED: 3 }, byCategory: [], bySeller: [], byModerator: [],
  daily: [{ date: new Date(now).toLocaleDateString('sv-SE'), approved: 4, rejected: 1 }],
  approvalByCategory: [
    { categoryId: 1, name: 'Giáo trình', approved: 9, rejected: 1 },
    { categoryId: 2, name: 'Laptop', approved: 2, rejected: 6 },
    { categoryId: 3, name: 'Ít tin', approved: 0, rejected: 2 },
  ],
});
const reportStats = (days: number) => ({ days, byStatus: { PENDING: 1, INVESTIGATING: 1, RESOLVED: 0, DISMISSED: 0 }, daily: [{ date: new Date(now).toLocaleDateString('sv-SE'), resolved: 2 }], byModerator: [] });

function mockBackend(over: Record<string, (params: any) => Promise<unknown>> = {}) {
  vi.mocked(protectedApi.get).mockImplementation(((url: string, config?: { params?: any }) => {
    const params = config?.params || {};
    if (over[url]) return over[url](params);
    if (url === '/api/v1/users/admin/users') return ok([mod, seller, buyer]);
    if (url === '/api/v1/listings') {
      const rows = params.status === 'PENDING_REVIEW' ? pending : [];
      return ok({ content: rows, totalElements: params.status === 'PENDING_REVIEW' ? 120 : 0 });
    }
    if (url === '/api/v1/listings/admin/stats') return ok(listingStats(params.days));
    if (url === '/api/v1/moderation/reports/stats') return ok(reportStats(params.days));
    if (url === '/api/v1/moderation/audit-logs') return ok({ content: [{ id: 2, moderatorId: 11, actionType: 'RESOLVE_REPORT', targetType: 'REPORT', targetId: 8, reason: 'Action: WARNING_SENT, notes: Lần đầu', createdAt: ago(1) }] });
    if (url === '/api/v1/listings/admin/moderation-logs') return ok({ content: [{ id: 3, listingId: 101, listingTitle: 'Giáo trình cũ', fromStatus: 'PENDING_REVIEW', toStatus: 'PUBLISHED', actorId: 11, createdAt: ago(2) }] });
    if (url === '/api/v1/moderation/reports') return ok({ content: reports, totalElements: reports.length });
    if (url === '/api/v1/transactions/disputes') return ok({ content: params.resolved ? closedDeals : disputes, totalElements: (params.resolved ? closedDeals : disputes).length });
    if (url === '/api/v1/moderation/keywords') return ok({ content: keywords, totalElements: keywords.length });
    if (url === '/api/v1/users/me/ui-prefs') return ok(serverPrefs[params.area] ?? null);
    if (/\/price-check$/.test(url)) return ok({ available: true, fairLow: 50000, fairHigh: 80000, verdict: 'HIGH' });
    if (/^\/api\/v1\/moderation\/penalties\/user\/\d+$/.test(url)) return ok([]);
    const one = /^\/api\/v1\/listings\/(\d+)$/.exec(url);
    if (one) return Number(one[1]) === 404 ? httpError(404, 'Không tìm thấy') : ok(listing(Number(one[1]), `Tin số ${one[1]}`, 1, { status: 'PUBLISHED' }));
    return ok([]);
  }) as any);
}

function Where() {
  const loc = useLocation();
  return <span data-testid="where">{loc.search}</span>;
}
const renderMod = (path = '/moderator') => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/moderator" element={<><ModeratorWorkspace /><Where /></>} /><Route path="/" element={<p>Trang chủ</p>} /></Routes>
  </MemoryRouter>,
);
const queue = () => screen.getByRole('list', { name: 'Danh sách' });
const currentItem = () => queue().querySelector('[aria-current="true"]')!;

describe('ModeratorWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute('data-adm-theme');
    window.scrollTo = vi.fn() as any;
    mockSession = { status: 'authenticated', user: mod };
    pending = [listing(1, 'Giáo trình Giải tích', 30), listing(2, 'Máy tính Casio', 3), listing(3, 'Bàn học gấp', 1)];
    reports = [report(7, { status: 'INVESTIGATING', assignedModeratorId: 11 }), report(8, { targetType: 'LISTING', targetId: 404 })];
    disputes = [deal(7)];
    closedDeals = [];
    keywords = [{ id: 1, keyword: 'súng', category: 'PROHIBITED_ITEM', severity: 'AUTO_REJECT', isActive: true }];
    serverPrefs = {};
    mockBackend();
    vi.mocked(protectedApi.put).mockImplementation(((_: string, body: unknown) => ok(body)) as any);
    vi.mocked(protectedApi.patch).mockImplementation(((url: string, body: any) => ok({ id: 0, ...body, url })) as any);
    vi.mocked(protectedApi.post).mockImplementation(((_: string, body: any) => ok({ id: 99, ...body })) as any);
  });

  it('chặn khách và sinh viên', () => {
    mockSession = { status: 'guest', user: null };
    const { unmount } = renderMod();
    expect(screen.getByTestId('moderator-access-denied')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /đăng nhập để tiếp tục/i })).toHaveAttribute('href', '/login?redirect=%2Fmoderator');
    unmount();
    mockSession = { status: 'authenticated', user: seller };
    renderMod();
    expect(screen.getByTestId('moderator-access-denied')).toBeInTheDocument();
    expect(protectedApi.get).not.toHaveBeenCalled();
  });

  it('chờ phiên đăng nhập; chuyển màn bằng menu và ô số liệu; link trang quản trị chỉ cho admin', async () => {
    mockSession = { status: 'loading', user: null };
    const { unmount } = renderMod();
    expect(screen.getByRole('status')).toBeInTheDocument();
    unmount();

    mockSession = { status: 'authenticated', user: mod };
    const view = renderMod();
    const nav = screen.getByRole('navigation', { name: 'Menu kiểm duyệt' });
    fireEvent.click(within(nav).getByRole('button', { name: /từ khoá cấm/i }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Từ khoá cấm');
    expect(screen.getByTestId('where')).toHaveTextContent('?tab=keywords');
    fireEvent.click(within(nav).getByRole('button', { name: /tổng quan/i }));
    fireEvent.click(await screen.findByRole('link', { name: /tin chờ duyệt/i }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Duyệt tin đăng');
    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản' }));
    expect(screen.queryByRole('menuitem', { name: 'Trang quản trị' })).toBeNull();
    view.unmount();

    mockSession = { status: 'authenticated', user: { ...mod, roles: ['ADMIN'] } };
    renderMod();
    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản' }));
    expect(screen.getByRole('menuitem', { name: 'Trang quản trị' })).toHaveAttribute('href', '/admin');
  });

  it('Tổng quan lấy số chờ từ tổng trên server, không đếm trang đã tải', async () => {
    renderMod();
    const tile = await screen.findByRole('link', { name: /tin chờ duyệt/i });
    await waitFor(() => expect(tile.querySelector('strong .sr-only')).toHaveTextContent('120'));
    // 1 báo cáo chờ + 1 đang xử lý + 1 tranh chấp đang mở
    await waitFor(() => expect(screen.getByRole('link', { name: /^báo cáo vi phạm/i }).querySelector('strong .sr-only')).toHaveTextContent('3'));
    expect(screen.getByRole('link', { name: /tin đã xét/i })).toHaveAttribute('href', '/moderator?tab=logs&kind=listings&days=14');
    // Tin số 1 chờ 30 giờ là việc quá hạn cũ nhất
    expect(screen.getByRole('link', { name: /quá hạn/i }).getAttribute('href')).toContain('id=1');
  });

  it('duyệt tin rồi tự chuyển sang mục kế tiếp', async () => {
    renderMod('/moderator?tab=listings');
    await waitFor(() => expect(currentItem()).toHaveTextContent('Giáo trình Giải tích'));
    expect(protectedApi.get).toHaveBeenCalledWith('/api/v1/listings', expect.objectContaining({ params: expect.objectContaining({ status: 'PENDING_REVIEW', sortBy: 'createdAt', sortDir: 'ASC' }) }));
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt tin' }));
    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith('/api/v1/listings/1/moderate', { status: 'PUBLISHED', reason: undefined }));
    await waitFor(() => expect(currentItem()).toHaveTextContent('Máy tính Casio'));
    expect(within(queue()).queryByText('Giáo trình Giải tích')).toBeNull();
    expect(await screen.findByText('Đã duyệt, tin đang hiển thị.')).toBeInTheDocument();
  });

  it('lỗi mạng khi duyệt: báo lỗi, tin vẫn ở hàng chờ, không dùng dữ liệu giả', async () => {
    vi.mocked(protectedApi.patch).mockImplementation(networkError as any);
    renderMod('/moderator?tab=listings&id=2');
    await waitFor(() => expect(currentItem()).toHaveTextContent('Máy tính Casio'));
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt tin' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(currentItem()).toHaveTextContent('Máy tính Casio');
    expect(within(queue()).getAllByRole('button')).toHaveLength(3);
    expect(screen.getByText('Chờ duyệt', { selector: '.adm-badge' })).toBeInTheDocument();
    expect(screen.queryByText('Đã duyệt, tin đang hiển thị.')).toBeNull();
  });

  it('409 khi duyệt: báo người khác đã xử lý và tải lại hàng chờ', async () => {
    vi.mocked(protectedApi.patch).mockImplementation((() => httpError(409, 'Đã xử lý')) as any);
    renderMod('/moderator?tab=listings');
    await waitFor(() => expect(currentItem()).toBeTruthy());
    const loads = () => vi.mocked(protectedApi.get).mock.calls.filter(([u, c]: any) => u === '/api/v1/listings' && c?.params?.status === 'PENDING_REVIEW').length;
    const before = loads();
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt tin' }));
    expect(await screen.findByText(/vừa được người khác xử lý/i)).toBeInTheDocument();
    await waitFor(() => expect(loads()).toBe(before + 1));
  });

  it('từ chối phải có lý do; bấm lý do gợi ý để điền', async () => {
    renderMod('/moderator?tab=listings');
    await waitFor(() => expect(currentItem()).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Từ chối' });
    expect(confirm).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hàng cấm' }));
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith('/api/v1/listings/1/moderate', { status: 'REJECTED', reason: 'Hàng cấm' }));
  });

  it('phím tắt không duyệt khi đang gõ, khi giữ phím hay khi có hộp thoại', async () => {
    renderMod('/moderator?tab=listings');
    await waitFor(() => expect(currentItem()).toBeTruthy());
    const search = screen.getByPlaceholderText('Tìm tiêu đề, người bán');
    fireEvent.keyDown(search, { key: 'a' });
    fireEvent.keyDown(currentItem(), { key: 'a', repeat: true });
    fireEvent.keyDown(currentItem(), { key: 'r' });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'a' });
    expect(protectedApi.patch).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^h[uủ][yỷ]$/i }));

    fireEvent.keyDown(currentItem(), { key: 'ArrowDown' });
    await waitFor(() => expect(currentItem()).toHaveTextContent('Máy tính Casio'));
    fireEvent.keyDown(currentItem(), { key: 'A' });
    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith('/api/v1/listings/2/moderate', expect.objectContaining({ status: 'PUBLISHED' })));
  });

  it.each([['reports', /^Đang xử lý/, 'filter=INVESTIGATING'], ['listings', /từ chối/i, 'filter=REJECTED']])('bấm tab ở màn %s thì đổi sang tab đó', async (screenKey, name, filter) => {
    renderMod(`/moderator?tab=${screenKey}`);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('id='));
    const tab = screen.getByRole('tab', { name });
    fireEvent.click(tab);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(filter));
    expect(tab).toHaveAttribute('aria-selected', 'true');
  });

  it('báo cáo và giao dịch cùng id không lẫn nhau', async () => {
    renderMod('/moderator?tab=reports&filter=INVESTIGATING');
    await waitFor(() => expect(within(queue()).getAllByRole('button')).toHaveLength(2));
    fireEvent.click(within(queue()).getByText(/TX-7/).closest('button')!);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('id=deal-7'));
    expect(screen.getByText('Hàng không đúng mô tả')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Chọn biện pháp' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('radio').map((r) => r.closest('label')!.textContent)).toEqual([expect.stringContaining('Hai bên đã thống nhất'), expect.stringContaining('Huỷ giao dịch')]);
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Hai bên đã gặp lại' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith('/api/v1/transactions/7/settle', { reason: 'Hai bên đã gặp lại' }));
    expect(protectedApi.patch).not.toHaveBeenCalledWith(expect.stringContaining('/moderation/reports/7'), expect.anything());
    await waitFor(() => expect(protectedApi.post).toHaveBeenCalledWith('/api/v1/moderation/audit-logs', expect.objectContaining({ actionType: 'SETTLE_DISPUTE', targetType: 'TRANSACTION', targetId: 7 })));
  });

  it('khoá tạm tài khoản gửi số ngày; lỗi thì giữ hộp thoại và báo lỗi', async () => {
    vi.mocked(protectedApi.patch).mockImplementationOnce((() => httpError(503, 'Chưa khoá được tài khoản')) as any);
    renderMod('/moderator?tab=reports&filter=INVESTIGATING&id=report-7');
    fireEvent.click(await screen.findByRole('button', { name: 'Chọn biện pháp' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('radio')).toHaveLength(3);
    fireEvent.click(within(dialog).getByLabelText(/khoá tạm thời/i));
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '10' } });
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Lừa đảo nhiều lần' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
    expect(await screen.findByText('Chưa khoá được tài khoản')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(protectedApi.patch).toHaveBeenLastCalledWith('/api/v1/moderation/reports/7/resolve', {
      resolutionAction: 'USER_TEMPORARILY_BANNED', resolutionNotes: 'Lừa đảo nhiều lần', banDurationDays: 10,
    }));
  });

  it('tin bị báo cáo đã xoá: hiện "Không còn tồn tại" và vẫn nhận xử lý được', async () => {
    renderMod('/moderator?tab=reports');
    expect(await within(await screen.findByRole('list', { name: 'Danh sách' })).findByText('Không còn tồn tại')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nhận xử lý' }));
    await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledWith('/api/v1/moderation/reports/8/assign'));
  });

  it('không tải được tranh chấp thì báo lỗi, không hiện dữ liệu mẫu', async () => {
    mockBackend({ '/api/v1/transactions/disputes': () => httpError(503, 'Dịch vụ giao dịch đang tắt') });
    renderMod('/moderator?tab=reports');
    expect(await screen.findByText('Dịch vụ giao dịch đang tắt')).toBeInTheDocument();
  });

  it('từ khoá: bật/tắt gọi server, kiểm tra thử dùng bộ dò của server', async () => {
    vi.mocked(protectedApi.put).mockImplementation(((url: string, body: any) => ok(url.includes('keywords') ? { ...keywords[0], ...body } : body)) as any);
    vi.mocked(protectedApi.post).mockImplementation((() => ok({ clean: false, flaggedKeywords: ['súng'], suggestedAction: 'AUTO_REJECT' })) as any);
    renderMod('/moderator?tab=keywords');
    fireEvent.click(await screen.findByRole('switch', { name: 'Bật từ khoá súng' }));
    await waitFor(() => expect(protectedApi.put).toHaveBeenCalledWith('/api/v1/moderation/keywords/1', { isActive: false }));
    fireEvent.change(screen.getByLabelText('Kiểm tra thử một đoạn văn'), { target: { value: 'Bán súng hơi' } });
    await waitFor(() => expect(protectedApi.post).toHaveBeenCalledWith('/api/v1/moderation/keywords/check', { text: 'Bán súng hơi' }), { timeout: 2000 });
    expect(await screen.findByText('súng', { selector: 'mark' })).toBeInTheDocument();
  });

  it('nhật ký gộp hai nguồn, hiện tiếng Việt, không hiện mã', async () => {
    renderMod('/moderator?tab=logs');
    const table = await screen.findByRole('table');
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(3));
    expect(within(table).getByText('Duyệt tin')).toBeInTheDocument();
    expect(within(table).getByText('Cảnh cáo')).toBeInTheDocument();
    expect(table.textContent).not.toMatch(/RESOLVE_|WARNING_SENT|Action:/);
  });

  it('tuỳ biến lưu riêng phần kiểm duyệt, rời trang thì gỡ nền tối', async () => {
    serverPrefs = { moderator: { theme: 'dark' } };
    const { unmount } = renderMod();
    await waitFor(() => expect(document.documentElement.dataset.admTheme).toBe('dark'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Tuỳ biến giao diện' })[0]);
    const drawer = await screen.findByRole('dialog');
    fireEvent.click(within(drawer).getByRole('tab', { name: 'Chỉ biểu tượng' }));
    await waitFor(() => expect(protectedApi.put).toHaveBeenCalledWith('/api/v1/users/me/ui-prefs', expect.objectContaining({ nav: 'mini', theme: 'dark' }), { params: { area: 'moderator' } }), { timeout: 2000 });
    unmount();
    expect(document.documentElement.dataset.admTheme).toBeUndefined();
  });
});

describe('logic kiểm duyệt', () => {
  it('cài đặt hỏng hoặc cũ về mặc định, khối mới xếp cuối', () => {
    const d = cleanPrefs(null);
    expect(cleanPrefs('{không phải json')).toEqual(d);
    expect(cleanPrefs('[1,2]')).toEqual(d);
    expect(cleanPrefs(JSON.stringify({ theme: 'neon', accent: 'gold', density: 1, nav: null, blocks: 'x' }))).toEqual(d);
    const p = cleanPrefs(JSON.stringify({ theme: 'dark', blocks: [{ id: 'recent', on: false }, { id: 'lạ' }, { id: 'recent' }] }));
    expect(p.theme).toBe('dark');
    expect(p.blocks[0]).toEqual({ id: 'recent', on: false });
    expect(p.blocks.map((b) => b.id)).toEqual(['recent', 'tiles', 'chart', 'weak', 'strong', 'waiting']);
    expect(moveBlock(p.blocks, 'recent', -1)).toBe(p.blocks);
    expect(moveBlock(p.blocks, 'recent', 1).map((b) => b.id).slice(0, 2)).toEqual(['tiles', 'recent']);
  });

  it('mục vừa xử lý rời danh sách thì chọn mục kế tiếp', () => {
    expect(pickCurrent(['1', '2', '3'], '2', [])).toBe('2');
    expect(pickCurrent(['1', '3'], '2', ['1', '2', '3'])).toBe('3');
    expect(pickCurrent(['1'], '3', ['1', '2', '3'])).toBe('1');
    expect(pickCurrent([], '3', ['3'])).toBe('');
  });

  it('phím tắt bị chặn trong ô nhập và khi giữ phím', () => {
    const input = document.createElement('input');
    const btn = document.createElement('button');
    const base = { repeat: false, ctrlKey: false, metaKey: false, altKey: false };
    expect(shortcutAllowed({ ...base, target: input } as any)).toBe(false);
    expect(shortcutAllowed({ ...base, repeat: true, target: btn } as any)).toBe(false);
    expect(shortcutAllowed({ ...base, ctrlKey: true, target: btn } as any)).toBe(false);
    expect(shortcutAllowed({ ...base, target: btn } as any)).toBe(true);
  });

  it('khoá của báo cáo và giao dịch tách theo loại; biện pháp theo đối tượng', () => {
    const cases = toCases([report(7), report(9, { targetType: 'COMMENT' }), report(10, { targetType: 'LISTING' })], [deal(7)], [deal(12, { status: 'COMPLETED' })]);
    expect(cases.map((c) => [c.key, c.status])).toEqual([
      ['report-7', 'PENDING'], ['report-9', 'PENDING'], ['report-10', 'PENDING'], ['deal-7', 'INVESTIGATING'], ['deal-12', 'RESOLVED'],
    ]);
    expect(measuresFor(cases[0])).toEqual(['WARNING_SENT', 'USER_TEMPORARILY_BANNED', 'USER_PERMANENTLY_BANNED']);
    expect(measuresFor(cases[1])).toEqual(['NO_ACTION']);
    expect(measuresFor(cases[2])).toEqual(['WARNING_SENT', 'CONTENT_REMOVED']);
    expect(measuresFor(cases[3])).toEqual(['SETTLE', 'CANCEL']);
  });

  it('danh mục dưới 5 tin đã xét không xếp hạng', () => {
    const rows = [{ categoryId: 1, name: 'A', approved: 9, rejected: 1 }, { categoryId: 2, name: 'B', approved: 2, rejected: 6 }, { categoryId: 3, name: 'C', approved: 0, rejected: 4 }];
    expect(rankCategories(rows, 'bad').map((c) => [c.categoryId, c.pct])).toEqual([[2, 75], [1, 10]]);
    expect(rankCategories(rows, 'good')[0]).toMatchObject({ categoryId: 1, pct: 90 });
  });

  it('ngày từ server khớp đúng ô theo giờ máy, không lệch theo UTC', () => {
    const today = new Date().toLocaleDateString('sv-SE');
    const s = dailySeries(7, [{ date: today, value: 3 }, { date: '2000-01-01', value: 9 }]);
    expect(s).toHaveLength(7);
    expect(s[6].value).toBe(3);
    expect(s.reduce((a, b) => a + b.value, 0)).toBe(3);
  });

  it('dò từ khoá không phân biệt hoa thường', () => {
    expect(scanWords('Bán SÚNG hơi', ['súng', 'ma tuý'])).toEqual(['súng']);
  });
});

