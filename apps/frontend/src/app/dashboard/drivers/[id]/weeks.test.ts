import { afterEach, describe, expect, it, vi } from 'vitest';
import { weekRanges, weekStart } from './weeks';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('weekStart', () => {
  it('returns the local Monday, also east of Greenwich', () => {
    // 2026-10-05 is a Monday. In Tokyo, local midnight is 15:00 UTC the day
    // before — `toISOString()` turned this Monday into Sunday 2026-10-04.
    vi.stubEnv('TZ', 'Asia/Tokyo');
    expect(weekStart('2026-10-05')).toBe('2026-10-05');
    expect(weekStart('2026-10-11')).toBe('2026-10-05');
    expect(weekStart('2026-10-12')).toBe('2026-10-12');
  });

  it('returns the local Monday west of Greenwich too', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    expect(weekStart('2026-10-07')).toBe('2026-10-05');
  });
});

describe('weekRanges', () => {
  it('splits a period into Monday weeks clipped to its ends', () => {
    expect(weekRanges('2026-09-30', '2026-10-13')).toEqual([
      { key: '2026-09-28', from: '2026-09-30', to: '2026-10-04' },
      { key: '2026-10-05', from: '2026-10-05', to: '2026-10-11' },
      { key: '2026-10-12', from: '2026-10-12', to: '2026-10-13' },
    ]);
  });
});
