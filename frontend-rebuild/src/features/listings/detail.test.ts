import { describe, expect, it } from 'vitest';
import { activityState, priceBar, timeAgo } from './Pages';
describe('listing detail helpers', () => {
  it('keeps price pin and fair range inside the bar', () => {
    for (const [price, low, high] of [[50, 100, 200], [150, 100, 200], [900, 100, 200]]) {
      const bar = priceBar(price, low, high);
      expect(bar.pin).toBeGreaterThan(0); expect(bar.pin).toBeLessThan(100); expect(bar.to - bar.from).toBeGreaterThanOrEqual(40);
    }
  });
  it('formats relative post time', () => {
    expect(timeAgo(new Date(Date.now() - 3 * 3600_000).toISOString(), 'vi')).toBe('3 giờ trước');
    expect(timeAgo('not a date', 'vi')).toBe('');
  });
  it('classifies seller activity', () => {
    const now = Date.parse('2026-12-21T12:00:00');
    expect(activityState('2026-12-21T11:59:00', now)).toBe('online');
    expect(activityState('2026-12-21T11:57:00', now)).toBe('recent');
    expect(activityState('2026-12-21T09:00:00', now)).toBe('recent');
    expect(activityState('2026-11-01T09:00:00', now)).toBe('old');
    expect(activityState(null, now)).toBeNull();
  });
});
