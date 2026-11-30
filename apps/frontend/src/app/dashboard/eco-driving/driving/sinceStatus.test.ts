import { describe, expect, it } from 'vitest';
import { toDateInputValue } from '@/lib/dates';
import { sinceStatus } from './sinceStatus';

describe('sinceStatus', () => {
  // Local noon: the local day is the same in every zone the suite runs in.
  const since = new Date(2026, 9, 3, 12, 0, 0).toISOString();
  const day = toDateInputValue(new Date(since));

  it('is none without a since date, or when the period starts on or after it', () => {
    expect(sinceStatus('2026-09-01', '2026-09-30', null)).toBe('none');
    expect(sinceStatus(day, '2026-10-10', since)).toBe('none');
    expect(sinceStatus('2026-10-05', '2026-10-10', since)).toBe('none');
  });

  it('is partial when the period straddles since: the API trims, data still shows', () => {
    expect(sinceStatus('2026-09-29', '2026-10-06', since)).toBe('partial');
    expect(sinceStatus('2026-09-29', day, since)).toBe('partial');
  });

  it('is all only when the period ends before since', () => {
    expect(sinceStatus('2026-09-01', '2026-10-02', since)).toBe('all');
  });
});
