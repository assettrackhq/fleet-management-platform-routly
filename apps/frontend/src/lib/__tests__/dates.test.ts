import { afterEach, describe, expect, it, vi } from 'vitest';
import { toDateInputValue, toIsoRange } from '../dates';

/**
 * The date fields are the reader's calendar, not Greenwich's. Node re-reads
 * `TZ` when it is assigned, so each case runs on both sides of the meridian:
 * a UTC-only machine would pass the bugs these guard against.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('toDateInputValue', () => {
  it('keeps the local day late in the evening east of Greenwich', () => {
    vi.stubEnv('TZ', 'Europe/Moscow');
    // 23:30 in Moscow is 20:30 UTC on the same day; 01:30 is the previous one in UTC.
    expect(toDateInputValue(new Date(2026, 9, 5, 23, 30))).toBe('2026-10-05');
    expect(toDateInputValue(new Date(2026, 9, 5, 1, 30))).toBe('2026-10-05');
  });

  it('keeps the local day late in the evening west of Greenwich', () => {
    vi.stubEnv('TZ', 'America/New_York');
    expect(toDateInputValue(new Date(2026, 9, 5, 22, 0))).toBe('2026-10-05');
  });
});

describe('toIsoRange', () => {
  it.each(['America/New_York', 'Europe/Moscow', 'UTC'])('covers whole local days in %s', (tz) => {
    vi.stubEnv('TZ', tz);
    const range = toIsoRange('2026-10-01', '2026-10-05');
    const from = new Date(range.from);
    const to = new Date(range.to);

    expect([from.getFullYear(), from.getMonth(), from.getDate()]).toEqual([2026, 9, 1]);
    expect([from.getHours(), from.getMinutes()]).toEqual([0, 0]);
    expect([to.getFullYear(), to.getMonth(), to.getDate()]).toEqual([2026, 9, 5]);
    expect([to.getHours(), to.getMinutes(), to.getMilliseconds()]).toEqual([23, 59, 999]);
  });
});
