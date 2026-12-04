import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import type { InternalAxiosRequestConfig } from 'axios';
beforeEach(() => { vi.resetModules(); localStorage.clear(); });
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });
async function harness() {
  const { AxiosError } = await import('axios');
  const { protectedApi, clearSession, saveSession } = await import('./client');
  const { publicApi } = await import('@/shared/api');
  const failed = (config: InternalAxiosRequestConfig, status: number) => new AxiosError('Fixture response', 'ERR_BAD_REQUEST', config, null, { status, data: {}, headers: {}, statusText: 'Fixture', config });
  return { protectedApi, publicApi, failed, clearSession, saveSession };
}
const result = (name: string) => ({ accessToken: `fixture-${name}`, refreshToken: `fixture-refresh-${name}`, user: { id: name === 'A' ? 1 : 2, fullName: name, roles: ['STUDENT'], verificationStatus: 'PENDING', accountStatus: 'ACTIVE' }, tokenType: 'Bearer', expiresIn: 3600 });
describe('R2.1 verified transport behavior (mock HTTP only)', () => {
  it('concurrent refresh rejection releases every waiter and clears invalid credentials', async () => {
    const { protectedApi, publicApi, failed, saveSession } = await harness(); saveSession(result('A'));
    let reject!: (error: unknown) => void;
    const gate = new Promise<never>((_, no) => { reject = no; });
    const post = vi.spyOn(publicApi, 'post').mockReturnValue(gate);
    protectedApi.defaults.adapter = async config => { throw failed(config, 401); };
    const responses = Promise.allSettled([protectedApi.get('/one'), protectedApi.get('/two'), protectedApi.get('/three')]);
    await waitFor(() => expect(post).toHaveBeenCalledOnce());
    const { AxiosError } = await import('axios'); reject(new AxiosError('Revoked', undefined, undefined, undefined, { status: 401, data: {}, statusText: '', headers: {}, config: { headers: {} } } as never));
    expect((await responses).every(response => response.status === 'rejected')).toBe(true);
    expect(localStorage.getItem('accessToken')).toBeNull(); expect(localStorage.getItem('refreshToken')).toBeNull();
  });
  it('a request retried after refresh cannot loop on another 401', async () => {
    const { protectedApi, publicApi, failed, saveSession } = await harness(); saveSession(result('A'));
    const post = vi.spyOn(publicApi, 'post').mockResolvedValue({ data: { success: true, data: result('A-new') } }); let calls = 0;
    protectedApi.defaults.adapter = async config => { calls++; throw failed(config, 401); };
    await expect(protectedApi.get('/one')).rejects.toBeDefined(); expect(post).toHaveBeenCalledOnce(); expect(calls).toBe(2); expect(localStorage.getItem('accessToken')).toBeNull();
  });
  it('403 never refreshes, clears the session or retries a write', async () => {
    const { protectedApi, publicApi, failed, saveSession } = await harness(); saveSession(result('A')); let calls = 0;
    const post = vi.spyOn(publicApi, 'post');
    protectedApi.defaults.adapter = async config => { calls++; throw failed(config, 403); };
    await expect(protectedApi.post('/api/v1/favorites', { listingId: 10 })).rejects.toBeDefined();
    expect(calls).toBe(1); expect(post).not.toHaveBeenCalled(); expect(localStorage.getItem('accessToken')).toBe('fixture-A');
  });
});
// R2.2 regressions require correct isolation.

describe('R2.2_SECURITY_REGRESSION — current behavior, NOT acceptance PASS', () => {
  it('R21-AUTH-001 refresh resurrects credentials after local logout', async () => {
    const { protectedApi, publicApi, failed, saveSession, clearSession } = await harness(); saveSession(result('A'));
    let finish!: (value: unknown) => void; const gate = new Promise(resolve => { finish = resolve; });
    const post = vi.spyOn(publicApi, 'post').mockReturnValue(gate);
    protectedApi.defaults.adapter = async config => { if (config.headers.Authorization === 'Bearer fixture-A-new') return { status: 200, data: {}, headers: {}, statusText: 'OK', config }; throw failed(config, 401); };
    const request = protectedApi.get('/api/v1/users/me'); await waitFor(() => expect(post).toHaveBeenCalledOnce());
    clearSession(); expect(localStorage.getItem('accessToken')).toBeNull();
    finish({ data: { success: true, data: result('A-new') } }); await expect(request).rejects.toBeDefined();
    expect(localStorage.getItem('accessToken')).toBeNull();
  });
  it('R21-AUTH-001 refresh for A overwrites the newer session B', async () => {
    const { protectedApi, publicApi, failed, saveSession } = await harness(); saveSession(result('A'));
    let finish!: (value: unknown) => void; const gate = new Promise(resolve => { finish = resolve; });
    const post = vi.spyOn(publicApi, 'post').mockReturnValue(gate);
    protectedApi.defaults.adapter = async config => { if (config.headers.Authorization === 'Bearer fixture-A-new') return { status: 200, data: {}, headers: {}, statusText: 'OK', config }; throw failed(config, 401); };
    const request = protectedApi.get('/api/v1/users/me'); await waitFor(() => expect(post).toHaveBeenCalledOnce());
    saveSession(result('B')); finish({ data: { success: true, data: result('A-new') } }); await expect(request).rejects.toBeDefined();
    expect(localStorage.getItem('accessToken')).toBe('fixture-B');
  });
  it('R21-AUTH-002 stale write started by A is replayed as B after a delayed 401', async () => {
    const { protectedApi, failed, saveSession } = await harness(); saveSession(result('A'));
    let rejectA!: () => void; let started = false; const seen: string[] = [];
    protectedApi.defaults.adapter = async config => {
      seen.push(String(config.headers.Authorization));
      if (config.headers.Authorization === 'Bearer fixture-A') { started = true; return new Promise((_, no) => { rejectA = () => no(failed(config, 401)); }); }
      return { status: 201, data: { success: true }, headers: {}, statusText: 'OK', config };
    };
    const request = protectedApi.post('/api/v1/favorites', { listingId: 10 }); await waitFor(() => expect(started).toBe(true));
    saveSession(result('B')); rejectA(); await expect(request).rejects.toBeDefined();
    expect(seen).toEqual(['Bearer fixture-A']); // Mock only. No real write was sent.
  });
});

for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) it(`rejects delayed ${method} A after login B without replay`, async () => {
  const { protectedApi, publicApi, failed, saveSession } = await harness(); saveSession(result('A'));
  const refresh = vi.spyOn(publicApi, 'post'); const seen: string[] = [];
  let reject!: () => void;
  protectedApi.defaults.adapter = config => { seen.push(String(config.headers.Authorization)); return new Promise((_, no) => { reject = () => no(failed(config, 401)); }); };
  const settled = protectedApi.request({ method, url: '/fixture-write' }).then(() => false, () => true);
  await waitFor(() => expect(seen).toHaveLength(1)); saveSession(result('B')); reject();
  expect(await settled).toBe(true); expect(seen).toEqual(['Bearer fixture-A']); expect(refresh).not.toHaveBeenCalled(); expect(localStorage.getItem('accessToken')).toBe('fixture-B');
});
it('late refresh rejection cannot clear B', async () => {
  const { protectedApi, publicApi, failed, saveSession } = await harness(); saveSession(result('A'));
  let reject!: (cause: unknown) => void;
  const post = vi.spyOn(publicApi, 'post').mockReturnValue(new Promise((_, no) => { reject = no; }));
  protectedApi.defaults.adapter = async config => { throw failed(config, 401); };
  const settled = protectedApi.get('/one').then(() => false, () => true);
  await waitFor(() => expect(post).toHaveBeenCalledOnce()); saveSession(result('B'));
  const { AxiosError } = await import('axios'); reject(new AxiosError('Revoked', undefined, undefined, undefined, { status: 401 } as never));
  expect(await settled).toBe(true); expect(localStorage.getItem('accessToken')).toBe('fixture-B');
});
for (const status of [0, 500]) it(`never replays an ambiguous mutation failure ${status}`, async () => {
  const { protectedApi, publicApi, failed, saveSession } = await harness(); saveSession(result('A'));
  const refresh = vi.spyOn(publicApi, 'post'); let calls = 0;
  protectedApi.defaults.adapter = async config => { calls++; throw failed(config, status); };
  await expect(protectedApi.post('/fixture', {})).rejects.toBeDefined(); expect(calls).toBe(1); expect(refresh).not.toHaveBeenCalled();
});
