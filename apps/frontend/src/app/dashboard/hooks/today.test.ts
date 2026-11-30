import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayRange } from './today';

/**
 * The live screen's figures are the reader's day. At half past one in the
 * morning in Moscow it is still yesterday in UTC, and a server asked for no
 * range at all answers for its own day — which is what this is here to stop.
 */

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function at(local: string) {
  vi.stubEnv('TZ', 'Europe/Moscow');
  vi.useFakeTimers();
  vi.setSystemTime(new Date(local));
}

describe('todayRange', () => {
  it('is the local day just after midnight, not the UTC one', () => {
    at('2026-10-05T01:30:00');
    expect(todayRange()).toEqual({ from: '2026-10-05', to: '2026-10-05' });
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-10-04');
  });

  it('is a single day, whatever the hour', () => {
    at('2026-10-07T23:10:00');
    const range = todayRange();
    expect(range.from).toBe(range.to);
    expect(range.to).toBe('2026-10-07');
  });
});
