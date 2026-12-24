import '@/i18n/config';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { protectedApi } from './client';
import { ProfileTab } from './ProfileTab';
import { HANDLE_RE, handleUnlockDate, passwordChecks, serverErrors, type Profile } from './settings';

vi.mock('./client', () => ({
  sessionGeneration: vi.fn(() => 1),
  isCurrentSession: vi.fn(() => true),
  protectedApi: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const httpError = (status: number, data: unknown) => {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('fail', String(status), config, null, { status, statusText: '', headers: {}, config, data });
};

describe('password rules (same function drives the meter and the checklist)', () => {
  it('counts each rule and only passes when all four hold', () => {
    expect(passwordChecks('')).toMatchObject({ passed: 0, ok: false });
    expect(passwordChecks('abcdef12').checks).toEqual({ len: true, upper: false, lower: true, digit: true });
    expect(passwordChecks('abcdef12')).toMatchObject({ passed: 3, ok: false });
    expect(passwordChecks('Abcdef12')).toMatchObject({ passed: 4, ok: true });
    expect(passwordChecks('Ab1').checks.len).toBe(false);
    expect(passwordChecks('Abcdef12'.repeat(5)).checks.len).toBe(false); // > 32
  });
});

describe('settings helpers', () => {
  it('handle regex matches the server rule', () => {
    expect(HANDLE_RE.test('minh-triet')).toBe(true);
    for (const bad of ['Minh Triết', '-ab', 'ab', 'ab-', 'a'.repeat(31)]) expect(HANDLE_RE.test(bad)).toBe(false);
  });
  it('handle is locked for 60 days after a change', () => {
    const now = new Date('2026-12-22T10:00:00');
    expect(handleUnlockDate(null, now)).toBeNull();
    expect(handleUnlockDate('2026-12-01T10:00:00', now)?.getMonth()).toBe(0); // 30/01/2027
    expect(handleUnlockDate('2026-09-01T10:00:00', now)).toBeNull();
  });
  it('server field errors are mapped to fields, other errors to a message', () => {
    expect(serverErrors(httpError(409, { code: 409, message: 'x', data: { handle: 'Tên gợi nhớ này đã có người dùng.' } })).fields).toEqual({ handle: 'Tên gợi nhớ này đã có người dùng.' });
    expect(serverErrors(httpError(500, { message: 'Lỗi máy chủ' }))).toEqual({ fields: {}, message: 'Lỗi máy chủ' });
  });
});

const profile: Profile = {
  id: 7, fullName: 'Nguyễn Minh Triết', email: 'dh52100123@student.stu.edu.vn', studentCode: 'DH52100123', phone: '0901234567',
  verificationStatus: 'VERIFIED', avatarUrl: null, faculty: null, bio: null, handle: null, handleChangedAt: null, showPhone: false,
};

describe('profile form', () => {
  beforeEach(() => {
    vi.mocked(protectedApi.get).mockResolvedValue({ data: { success: true, data: ['Công nghệ Thông tin'] } } as never);
    vi.mocked(protectedApi.put).mockReset();
  });
  const renderForm = (onSaved = vi.fn()) => render(<MemoryRouter><ProfileTab profile={profile} onSaved={onSaved}/></MemoryRouter>);

  it('does not report "Đã lưu" when the server fails', async () => {
    vi.mocked(protectedApi.put).mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'));
    const onSaved = vi.fn();
    renderForm(onSaved);
    fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Không kết nối được máy chủ/);
    expect(screen.queryByText('Đã lưu')).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('marks the field the server rejected with aria-invalid and describes it', async () => {
    vi.mocked(protectedApi.put).mockRejectedValue(httpError(409, { code: 409, message: 'x', data: { handle: 'Tên gợi nhớ này đã có người dùng.' } }));
    renderForm();
    const handle = screen.getByRole('textbox', { name: 'Tên gợi nhớ' });
    fireEvent.change(handle, { target: { value: 'da-co' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/ }));
    await waitFor(() => expect(handle).toHaveAttribute('aria-invalid', 'true'));
    expect(handle).toHaveAccessibleDescription(/Tên gợi nhớ này đã có người dùng/);
    expect(vi.mocked(protectedApi.put).mock.calls[0][1]).toMatchObject({ handle: 'da-co', fullName: 'Nguyễn Minh Triết' });
  });

  it('blocks invalid input on the client before calling the server', () => {
    renderForm();
    fireEvent.change(screen.getByRole('textbox', { name: /Họ và tên/ }), { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/ }));
    expect(screen.getByRole('textbox', { name: /Họ và tên/ })).toHaveAttribute('aria-invalid', 'true');
    expect(protectedApi.put).not.toHaveBeenCalled();
  });
});
