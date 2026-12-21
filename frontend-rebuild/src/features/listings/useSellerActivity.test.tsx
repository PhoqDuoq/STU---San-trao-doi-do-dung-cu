import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import '@/i18n/config';
import * as api from '@/shared/api';
import { useSellerActivity } from './useSellerActivity';

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
describe('useSellerActivity', () => {
  it('uses the profile value first, then refreshes every 30 seconds', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-21T12:00:00') });
    const getData = vi.spyOn(api, 'getData').mockResolvedValue({ lastActiveAt: '2026-12-21T11:59:00' });
    const { result } = renderHook(() => useSellerActivity(5, '2026-12-21T09:00:00'));
    expect(result.current.activity).toBe('recent');
    expect(result.current.text).toBe('Hoạt động 3 giờ trước');
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(getData).toHaveBeenCalledWith('/api/v1/users/5/public', expect.anything());
    expect(result.current.activity).toBe('online');
    expect(result.current.text).toBe('Đang hoạt động');
  });
  it('returns no text when the seller has no activity data', () => {
    const { result } = renderHook(() => useSellerActivity(5, null));
    expect(result.current).toEqual({ activity: null, text: null });
  });
});
