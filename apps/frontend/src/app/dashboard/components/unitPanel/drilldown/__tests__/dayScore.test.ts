import { describe, expect, it } from 'vitest';
import type { TripResponse } from '@/lib/api';
import { dayScore } from '../dayScore';

const trip = (distance: number, score: number | null) =>
  ({ distance, drivingScore: { violations: 0, cost: 0, score, level: null } }) as TripResponse;

describe('dayScore', () => {
  it('weights each trip by its distance', () => {
    // A long clean trip outweighs a short rough one.
    expect(dayScore([trip(90, 100), trip(10, 50)])).toBe(95);
  });

  it('has no score for a day of unscored trips', () => {
    expect(dayScore([trip(12, null), { distance: 4 } as TripResponse])).toBeNull();
    expect(dayScore([])).toBeNull();
  });
});
