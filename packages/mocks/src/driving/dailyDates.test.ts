import { afterAll, describe, expect, it, vi } from 'vitest';

/**
 * The daily chart labels each bar with the date the API sends. The window
 * starts at the viewer's local midnight, so east of Greenwich its UTC date is
 * the day before; each day has to be named by the viewer's calendar instead.
 */

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe.each(['Europe/Stockholm', 'America/New_York', 'UTC'])('daily dates in %s', (zone) => {
  it('names each day by its local calendar date', async () => {
    vi.stubEnv('TZ', zone);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 19, 12, 0));
    vi.resetModules();
    const { drivingDaily } = await import('./index.js');

    const from = new Date(2026, 9, 17).toISOString();
    const to = new Date(2026, 9, 19, 23, 59, 59, 999).toISOString();
    expect(drivingDaily(from, to).map((day) => day.date)).toEqual([
      '2026-10-17',
      '2026-10-18',
      '2026-10-19',
    ]);
  });
});
