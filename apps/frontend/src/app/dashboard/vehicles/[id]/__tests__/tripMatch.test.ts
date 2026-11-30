import { describe, expect, it } from 'vitest';
import { placeOfStop, tripFor } from '@/components/vehicle/overview/day/tripMatch';
import type { Activity } from '@/lib/api';

/**
 * An interval and a logbook trip describing the same journey are matched by
 * time, because the two are computed apart and share no id.
 */

const activity = (over: Partial<Activity>): Activity =>
  ({
    id: 'a1',
    vehicleId: 'v1',
    type: 'trip',
    severity: 'LOW',
    begin: '2026-08-26T09:00:00Z',
    end: '2026-08-26T10:00:00Z',
    metrics: {},
    partition: '',
    tags: [],
    ...over,
  }) as Activity;

describe('tripFor', () => {
  const trip = (id: string, startTime: string, endTime: string) => ({ id, startTime, endTime });

  it('finds the logbook trip a span describes, by the most overlap', () => {
    const trips = [
      trip('t-before', '2026-08-26T08:00:00Z', '2026-08-26T09:05:00Z'),
      trip('t-same', '2026-08-26T09:00:30Z', '2026-08-26T10:00:10Z'),
    ];

    expect(tripFor(activity({}), trips)?.id ?? null).toBe('t-same');
  });

  it('finds none when no trip ran during the span', () => {
    const trips = [trip('t-other', '2026-08-26T11:00:00Z', '2026-08-26T12:00:00Z')];

    expect(tripFor(activity({}), trips)?.id ?? null).toBeNull();
  });

  it('never matches a neighbour that only touches the span', () => {
    const trips = [
      trip('t-before', '2026-08-26T08:00:00Z', '2026-08-26T09:00:00Z'),
      trip('t-after', '2026-08-26T10:00:00Z', '2026-08-26T11:00:00Z'),
    ];

    expect(tripFor(activity({}), trips)?.id ?? null).toBeNull();
  });

  it('ignores a trip that shares only a sliver of the span', () => {
    const trips = [trip('t-next', '2026-08-26T09:55:00Z', '2026-08-26T11:00:00Z')];

    expect(tripFor(activity({}), trips)?.id ?? null).toBeNull();
  });
});

describe('placeOfStop', () => {
  const trip = (id: string, startTime: string, endTime: string) => ({
    id,
    startTime,
    endTime,
    startAddress: `${id} start`,
    endAddress: `${id} end`,
  });
  const stop = activity({ type: 'parking', begin: '2026-08-26T10:00:00Z', end: null });

  it('puts a stop where the trip before it ended', () => {
    const trips = [
      trip('early', '2026-08-26T07:00:00Z', '2026-08-26T08:00:00Z'),
      trip('last', '2026-08-26T09:00:00Z', '2026-08-26T10:00:20Z'),
    ];
    expect(placeOfStop(stop, trips)).toBe('last end');
  });

  it('falls back to where the next trip began, for the night before the first one', () => {
    expect(placeOfStop(stop, [trip('next', '2026-08-26T11:00:00Z', '2026-08-26T12:00:00Z')])).toBe(
      'next start'
    );
  });
});
