import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { waitFor } from '@testing-library/react';
import { publicApi } from '@/shared/api';
import { protectedApi, safeReturn } from './client';
import { isVerified, validId } from '@/features/listings/Pages';
const originalAdapter = protectedApi.defaults.adapter;
const reject = (config: InternalAxiosRequestConfig, status: number) => new AxiosError('Test response', 'ERR_BAD_REQUEST', config, null, { status, data: {}, headers: {}, statusText: 'Test', config });
beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
afterEach(() => { protectedApi.defaults.adapter = originalAdapter; vi.restoreAllMocks(); });
describe('R2 contract safety', () => {
  it.each([
    '//outside.test',
    '///evil.com',
    '//evil.com/admin',
    '/\\outside.test',
    '/admin\\evil.com',
    'https://outside.test',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    ' /admin',
    '/api/v1/auth/logout',
    '/login',
    '/admin/../../evil.com',
    '/admin/../evil.com',
    '/admin//evil.com',
    '/admin/%2e%2e/evil.com',
    '/admin/%2E%2E/evil.com',
    '/admin/./evil.com',
    '/admin/evil.com',
    '/admin@evil.com',
    '/admin-evil',
    '/admin#//evil.com',
    '/listings/../../evil.com',
    '/moderator/../../evil.com',
    '/moderator//evil.com',
  ])('rejects unsafe or unsupported return %s', path => expect(safeReturn(path)).toBe('/favorites'));
  it('preserves safe return and query', () => {
    expect(safeReturn('/listings/7?from=search')).toBe('/listings/7?from=search');
    expect(safeReturn('/admin')).toBe('/admin');
    expect(safeReturn('/admin/')).toBe('/admin/');
    expect(safeReturn('/admin?tab=roster')).toBe('/admin?tab=roster');
    expect(safeReturn('/moderator?tab=roster')).toBe('/moderator?tab=roster');
    expect(safeReturn('/')).toBe('/');
  });
  it('accepts only bounded positive IDs', () => { expect(validId('7')).toBe(true); for (const id of ['0', '-1', 'new', '1.5', '99999999999999999999']) expect(validId(id)).toBe(false); });
  it('uses authoritative verificationStatus, not an unpopulated boolean', () => { const seller = { id: 1, fullName: 'Test', verificationStatus: 'VERIFIED', isStudentVerified: false, createdAt: '' }; expect(isVerified(seller)).toBe(true); expect(isVerified({ ...seller, verificationStatus: 'PENDING', isStudentVerified: true })).toBe(false); });
});
describe('R2 JWT rotation transport', () => {
  it('shares one refresh for concurrent requests and rotates existing storage keys', async () => {
    localStorage.setItem('accessToken', 'old'); localStorage.setItem('refreshToken', 'refresh');
    let finish!: () => void; const gate = new Promise<void>(resolve => { finish = resolve; });
    const refresh = vi.spyOn(publicApi, 'post').mockImplementation(async () => { await gate; return { data: { success: true, data: { accessToken: 'new', refreshToken: 'rotated', user: { id: 1, fullName: 'Test', roles: ['STUDENT'] } } } }; });
    protectedApi.defaults.adapter = async config => { if (config.headers.Authorization !== 'Bearer new') throw reject(config, 401); return { data: {}, status: 200, statusText: 'OK', headers: {}, config }; };
    const requests = Promise.all([protectedApi.get('/api/v1/users/me'), protectedApi.get('/api/v1/favorites/check/1')]);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1)); finish(); await requests;
    expect(refresh).toHaveBeenCalledWith('/api/v1/auth/refresh', { refreshToken: 'refresh' }); expect(localStorage.getItem('accessToken')).toBe('new'); expect(localStorage.getItem('refreshToken')).toBe('rotated');
  });
  it('does not refresh a 403 or change credentials', async () => {
    localStorage.setItem('accessToken', 'valid'); const refresh = vi.spyOn(publicApi, 'post');
    protectedApi.defaults.adapter = async config => { throw reject(config, 403); };
    await expect(protectedApi.get('/api/v1/favorites/check/1')).rejects.toBeDefined(); expect(refresh).not.toHaveBeenCalled(); expect(localStorage.getItem('accessToken')).toBe('valid');
  });
  it('missing refresh rejects without leaving a stuck queue', async () => {
    localStorage.setItem('accessToken', 'old'); protectedApi.defaults.adapter = async config => { throw reject(config, 401); };
    await expect(protectedApi.get('/first')).rejects.toBeDefined(); expect(localStorage.getItem('accessToken')).toBeNull();
    localStorage.setItem('accessToken', 'second'); await expect(protectedApi.get('/second')).rejects.toBeDefined(); expect(localStorage.getItem('accessToken')).toBeNull();
  });
  it('network refresh failure preserves credentials for recovery', async () => {
    localStorage.setItem('accessToken', 'old'); localStorage.setItem('refreshToken', 'valid-refresh'); vi.spyOn(publicApi, 'post').mockRejectedValue(new AxiosError('Network Error'));
    protectedApi.defaults.adapter = async config => { throw reject(config, 401); };
    await expect(protectedApi.get('/first')).rejects.toBeDefined(); expect(localStorage.getItem('refreshToken')).toBe('valid-refresh');
  });
});
