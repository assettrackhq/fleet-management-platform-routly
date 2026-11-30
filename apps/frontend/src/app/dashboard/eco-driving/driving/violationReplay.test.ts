import { describe, expect, it } from 'vitest';
import type { FlatViolation } from '@/lib/violationFormat';
import { violationReplay } from './violationReplay';

const row = (overrides: Partial<FlatViolation> = {}) =>
  ({
    id: 'act-1',
    activityId: 'act-1',
    tripId: 'trip-1',
    dateTime: '2026-10-04T20:00:00.000Z',
    ...overrides,
  }) as FlatViolation;

describe('violationReplay', () => {
  it('opens the trip the violation began in, on the map at its moment', () => {
    expect(violationReplay(row())).toEqual({
      to: '/dashboard/trips/$id',
      params: { id: 'trip-1' },
      search: { tab: 'map', t: '2026-10-04T20:00:00.000Z' },
    });
  });

  it('opens the violation as an activity when no trip covers it', () => {
    expect(violationReplay(row({ tripId: null }))).toEqual({
      to: '/dashboard/activities/$id',
      params: { id: 'act-1' },
      search: { tab: 'map', t: '2026-10-04T20:00:00.000Z' },
    });
  });
});
