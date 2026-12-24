import { describe, expect, it } from 'vitest';
import { fromCron, toCron } from './CleanupPanel';

describe('cleanup schedule ↔ cron', () => {
  it('each frequency maps to one unambiguous cron and back', () => {
    for (const cron of ['0 30 3 * * *', '0 0 2 * * MON', '0 15 1 1 * *', '0 0 4 L * *', '0 0 5 29 2 *']) expect(toCron(fromCron(cron))).toBe(cron);
    expect(fromCron('0 30 3 * * *')).toMatchObject({ freq: 'daily', time: '03:30' });
    expect(fromCron('0 0 2 * * MON')).toMatchObject({ freq: 'weekly', day: 'MON' });
    expect(fromCron('0 15 1 1 * *')).toMatchObject({ freq: 'monthly', day: '1' });
    expect(fromCron('0 0 5 29 2 *')).toMatchObject({ freq: 'yearly', day: '29', month: '2' });
  });
  it('old contradictory schedules collapse to the frequency they really run at', () => {
    expect(toCron(fromCron('0 0 3 * 3 *'))).toBe('0 0 3 * * *');   // "mọi ngày" + "tháng 3" → hằng ngày
    expect(toCron(fromCron('0 0 3 * 3 MON'))).toBe('0 0 3 * * MON'); // "thứ hai" + "tháng 3" → hằng tuần
  });
});
