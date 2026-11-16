import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AppRoutes } from '@/routes/AppRoutes';
import { authApi } from '@/api/authApi';
import { studentApi } from '@/api/studentApi';
import type { UserProfileResponse } from '@/types/identity';

const user: UserProfileResponse = { id: 1, email: 'fixture@example.test', studentCode: 'TEST001', fullName: 'Sinh viên kiểm thử', phone: null, avatarUrl: null, verificationStatus: 'PENDING', accountStatus: 'ACTIVE', roles: ['ROLE_STUDENT'], createdAt: '2026-11-15T08:00:00', verifiedAt: null };
function mount(path: string) { return render(<MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider><AppRoutes /></AuthProvider></ToastProvider></MemoryRouter>); }
function session(profile: UserProfileResponse) {
  localStorage.setItem('accessToken', 'fixture-access'); localStorage.setItem('refreshToken', 'fixture-refresh'); localStorage.setItem('user', JSON.stringify(profile));
  vi.spyOn(authApi, 'getProfile').mockResolvedValue({ success: true, data: profile });
}
beforeEach(() => { vi.spyOn(studentApi, 'getMyVerifications').mockResolvedValue({ success: true, data: [] }); vi.spyOn(studentApi, 'getPendingVerifications').mockResolvedValue({ success: true, data: [] }); });
describe('Existing Auth/RBAC with redesigned shared components (mocked API)', () => {
  it('login keeps endpoint payload, storage keys and return destination', async () => {
    const login = vi.spyOn(authApi, 'login').mockResolvedValue({ success: true, data: { accessToken: 'fixture-access', refreshToken: 'fixture-refresh', user } });
    mount('/profile');
    await userEvent.type(await screen.findByLabelText(/Email hoặc Mã số sinh viên/), 'TEST001');
    await userEvent.type(screen.getByLabelText(/Mật khẩu/, { selector: 'input[name="password"]' }), 'Fixture123!');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập ngay' }));
    await waitFor(() => expect(login).toHaveBeenCalledWith({ emailOrStudentCode: 'TEST001', password: 'Fixture123!' }));
    await waitFor(() => expect(localStorage.getItem('accessToken')).toBe('fixture-access'));
    expect(localStorage.getItem('refreshToken')).toBe('fixture-refresh');
    expect(await screen.findByRole('heading', { name: /Xác/ })).toBeVisible();
  });
  it('register still submits the original normalized payload and enters verification', async () => {
    const register = vi.spyOn(authApi, 'register').mockResolvedValue({ success: true, data: { accessToken: 'fixture-access', refreshToken: 'fixture-refresh', user } });
    mount('/register');
    await userEvent.type(screen.getByLabelText(/Họ và tên/), 'Sinh viên kiểm thử');
    await userEvent.type(screen.getByLabelText(/Email/), 'fixture@example.test');
    await userEvent.type(screen.getByLabelText('Mật khẩu', { exact: false, selector: 'input[name="password"]' }), 'Fixture123!');
    await userEvent.type(screen.getByLabelText(/Xác nhận mật khẩu/), 'Fixture123!');
    await userEvent.click(screen.getByRole('button', { name: /Đăng ký tài khoản/ }));
    await waitFor(() => expect(register).toHaveBeenCalledWith({ fullName: 'Sinh viên kiểm thử', email: 'fixture@example.test', password: 'Fixture123!' }));
    expect(await screen.findByRole('heading', { name: /Xác/ })).toBeVisible();
  });
  it('restores a session and clears all three storage keys on logout', async () => {
    session(user); const logout = vi.spyOn(authApi, 'logout').mockResolvedValue({ success: true }); mount('/profile');
    await screen.findByRole('heading', { name: /Xác/ });
    await userEvent.click(screen.getByRole('button', { name: 'Mở menu tài khoản' }));
    await userEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    await waitFor(() => expect(logout).toHaveBeenCalledOnce());
    for (const key of ['accessToken', 'refreshToken', 'user']) expect(localStorage.getItem(key)).toBeNull();
    expect(await screen.findByRole('button', { name: 'Đăng nhập ngay' })).toBeVisible();
  });
  it.each([
    ['ROLE_STUDENT', '/admin', false], ['ROLE_STUDENT', '/moderator', false],
    ['ROLE_MODERATOR', '/admin', false], ['ROLE_MODERATOR', '/moderator', true],
    ['ROLE_ADMIN', '/admin/categories', true], ['ROLE_ADMIN', '/moderator', true],
  ])('%s access to %s remains %s', async (role, path, allowed) => {
    session({ ...user, roles: [role] }); mount(path);
    if (allowed) expect(await screen.findByRole('main')).toBeVisible();
    else expect(await screen.findByText(/không có vai trò phù hợp/i)).toBeVisible();
    if (allowed) await waitFor(() => expect(screen.queryByText(/Đang xác minh phiên/)).not.toBeInTheDocument());
  });
  it.each(['LOCKED', 'SUSPENDED'] as const)('blocks %s accounts unchanged', async (accountStatus) => {
    session({ ...user, accountStatus }); mount('/profile');
    expect(await screen.findByText(/tạm khóa hoặc đình chỉ/)).toBeVisible();
  });
  it('does not add a VERIFIED requirement to profile', async () => {
    session(user); mount('/profile');
    expect(await screen.findByRole('heading', { name: /Xác/ })).toBeVisible();
    expect(screen.queryByText(/không có vai trò phù hợp/)).not.toBeInTheDocument();
  });
});
