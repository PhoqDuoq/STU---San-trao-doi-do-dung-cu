import { beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import type { AxiosResponse } from 'axios';

beforeEach(() => { vi.resetModules(); window.history.replaceState({}, '', '/login'); });
describe('Unchanged Axios refresh queue (simulated HTTP transport)', () => {
  it('rotates once for concurrent 401 responses and retries every request with the new token', async () => {
    const { default: axios, AxiosError, AxiosHeaders } = await import('axios');
    const { apiClient } = await import('@/api/client');
    localStorage.setItem('accessToken', 'fixture-old'); localStorage.setItem('refreshToken', 'fixture-refresh');
    let finish: ((response: AxiosResponse) => void) | undefined;
    const pending = new Promise<AxiosResponse>((resolve) => { finish = resolve; });
    const refresh = vi.spyOn(axios, 'post').mockReturnValue(pending);
    apiClient.defaults.adapter = async (config) => {
      if (config.headers.Authorization !== 'Bearer fixture-new') throw new AxiosError('Expired', 'ERR_BAD_REQUEST', config, null, { data: {}, status: 401, statusText: 'Unauthorized', headers: {}, config });
      return { data: { success: true }, status: 200, statusText: 'OK', headers: {}, config };
    };
    const responses = Promise.all([apiClient.get('/api/v1/users/me'), apiClient.get('/api/v1/students/my-verifications'), apiClient.get('/api/v1/listings/my-listings')]);
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(refresh).toHaveBeenCalledWith(expect.stringContaining('/api/v1/auth/refresh'), { refreshToken: 'fixture-refresh' });
    if (!finish) throw new Error('Missing refresh resolver');
    finish({ data: { success: true, data: { accessToken: 'fixture-new', refreshToken: 'fixture-rotated' } }, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } });
    const result = await responses;
    expect(result).toHaveLength(3); expect(refresh).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('accessToken')).toBe('fixture-new');
    expect(localStorage.getItem('refreshToken')).toBe('fixture-rotated');
  });
  it('rejects queued requests and clears stored credentials if refresh fails', async () => {
    const { default: axios, AxiosError } = await import('axios');
    const { apiClient } = await import('@/api/client');
    localStorage.setItem('accessToken', 'fixture-old'); localStorage.setItem('refreshToken', 'fixture-revoked'); localStorage.setItem('user', '{}');
    let rejectRefresh: ((reason: Error) => void) | undefined;
    const pending = new Promise<AxiosResponse>((_, reject) => { rejectRefresh = reject; });
    const refresh = vi.spyOn(axios, 'post').mockReturnValue(pending);
    apiClient.defaults.adapter = async (config) => { throw new AxiosError('Expired', 'ERR_BAD_REQUEST', config, null, { data: {}, status: 401, statusText: 'Unauthorized', headers: {}, config }); };
    const results = Promise.allSettled([apiClient.get('/api/v1/users/me'), apiClient.get('/api/v1/students/my-verifications')]);
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    if (!rejectRefresh) throw new Error('Missing refresh reject');
    rejectRefresh(new Error('Fixture refresh rejected'));
    expect((await results).every((result) => result.status === 'rejected')).toBe(true);
    for (const key of ['accessToken', 'refreshToken', 'user']) expect(localStorage.getItem(key)).toBeNull();
  });
  it('does not refresh login/register failures', async () => {
    const { default: axios, AxiosError } = await import('axios');
    const { apiClient } = await import('@/api/client');
    const refresh = vi.spyOn(axios, 'post');
    apiClient.defaults.adapter = async (config) => { throw new AxiosError('Invalid', 'ERR_BAD_REQUEST', config, null, { data: {}, status: 401, statusText: 'Unauthorized', headers: {}, config }); };
    const results = await Promise.allSettled([apiClient.post('/api/v1/auth/login', {}), apiClient.post('/api/v1/auth/register', {})]);
    expect(results.every((result) => result.status === 'rejected')).toBe(true); expect(refresh).not.toHaveBeenCalled();
  });
});
