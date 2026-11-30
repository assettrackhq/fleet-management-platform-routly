import { describe, expect, it } from 'vitest';
import { periodTotals } from '@/components/vehicle/overview/periodTotals';
import type { Activity } from '@/lib/api';

const H = 3_600_000;
const from = Date.parse('2026-10-05T00:00:00Z');
const at = (hours: number) => new Date(from + hours * H).toISOString();
const span = (id: string, type: string, begin: number, end: number | null) =>
  ({ id, type, begin: at(begin), end: end === null ? null : at(end) }) as unknown as Activity;

describe('periodTotals', () => {
  it('clips the edges and runs the open interval to now, as the strip does', () => {
    // The summary as the API gives it: last night's parking whole, the open trip left out.
    const summary = [
      { type: 'parking', count: 1, totalSeconds: 13 * 3600, open: 0 },
      { type: 'trip', count: 2, totalSeconds: 3600, open: 1 },
    ];
    const overnight = span('p1', 'parking', -6, 7);
    const driving = span('t2', 'trip', 9, null);
    const totals = periodTotals(summary, [overnight, driving, overnight], {
      from,
      to: from + 24 * H,
      now: from + 10 * H,
    });
    expect(totals.get('parking')).toEqual({ count: 1, seconds: 7 * 3600 });
    expect(totals.get('trip')).toEqual({ count: 2, seconds: 2 * 3600 });
  });
});
