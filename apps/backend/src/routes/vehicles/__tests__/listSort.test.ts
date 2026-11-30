import { describe, expect, it } from 'vitest';
import type { CurrentDriver } from '../../../services/drivers/currentDrivers.js';
import type { EventAggregate } from '../../../services/vehicles/eventAggregates.js';
import { type SortCandidate, sortCandidates } from '../../../services/vehicles/list/fetch.js';
import type { LatestPosition } from '../../../services/vehicles/list/types.js';

const MIN = 60_000;

function candidate(id: string, name: string, overrides?: Partial<SortCandidate>): SortCandidate {
  return { id, ident: `ident-${id}`, name, assetClass: 'POWERED', ...overrides };
}

function position(fields: Partial<LatestPosition>): LatestPosition {
  return {
    lat: 55,
    lon: 37,
    speed: 0,
    course: 0,
    timestamp: new Date().toISOString(),
    ignition: 0,
    fuel_level: 0,
    ...fields,
  } as LatestPosition;
}

function maps(
  positions: Record<string, Partial<LatestPosition>>,
  aggregates: Record<string, Partial<EventAggregate>>
) {
  return {
    positionsByIdent: new Map(
      Object.entries(positions).map(([ident, fields]) => [ident, position(fields)])
    ),
    aggregatesById: new Map(
      Object.entries(aggregates).map(
        ([id, fields]) =>
          [
            id,
            { trips: 0, distance: 0, speedingCount: 0, harshCount: 0, idleMinutes: 0, ...fields },
          ] as [string, EventAggregate]
      )
    ),
    offlineThresholdMs: 10 * MIN,
  };
}

const ids = (rows: SortCandidate[]) => rows.map((row) => row.id);

describe('sortCandidates', () => {
  it('orders by name in both directions', () => {
    const rows = [candidate('b', 'Bravo'), candidate('a', 'Alpha'), candidate('c', 'Charlie')];
    const m = maps({}, {});
    expect(ids(sortCandidates(rows, 'name', 'asc', m))).toEqual(['a', 'b', 'c']);
    expect(ids(sortCandidates(rows, 'name', 'desc', m))).toEqual(['c', 'b', 'a']);
  });

  it('orders trips and distance numerically, zeros included', () => {
    const rows = [candidate('a', 'A'), candidate('b', 'B'), candidate('c', 'C')];
    const m = maps(
      {},
      { a: { trips: 1, distance: 100 }, b: { trips: 5, distance: 10 }, c: { trips: 3 } }
    );
    expect(ids(sortCandidates(rows, 'trips', 'desc', m))).toEqual(['b', 'c', 'a']);
    expect(ids(sortCandidates(rows, 'distance', 'asc', m))).toEqual(['c', 'b', 'a']);
  });

  it('sorts a missing reading last in both directions', () => {
    const now = new Date().toISOString();
    const rows = [candidate('a', 'A'), candidate('b', 'B'), candidate('c', 'C', { ident: null })];
    const m = maps(
      { 'ident-a': { timestamp: now, speed: 10 }, 'ident-b': { timestamp: now, speed: 90 } },
      {}
    );
    expect(ids(sortCandidates(rows, 'speed', 'asc', m))).toEqual(['a', 'b', 'c']);
    expect(ids(sortCandidates(rows, 'speed', 'desc', m))).toEqual(['b', 'a', 'c']);
    expect(ids(sortCandidates(rows, 'lastSeen', 'desc', m))).toEqual(['a', 'b', 'c']);
  });

  it('breaks ties by name so paging is stable', () => {
    const rows = [candidate('b', 'Bravo'), candidate('a', 'Alpha')];
    const m = maps({}, { a: { trips: 2 }, b: { trips: 2 } });
    expect(ids(sortCandidates(rows, 'trips', 'desc', m))).toEqual(['a', 'b']);
  });

  /**
   * Two vehicles may carry the same name — the plate is what is unique. A
   * name tiebreak leaves those two in whatever order the candidate query
   * happened to return them in, and page 2 is a separate query, free to
   * return the other one. The order has to be total, so that the same set
   * gives the same answer however it arrives.
   */
  it('orders a repeated name the same way whichever order it arrives in', () => {
    const m = maps({}, { a: { trips: 2 }, b: { trips: 2 } });
    const forwards = [candidate('a', 'Same'), candidate('b', 'Same')];
    const backwards = [candidate('b', 'Same'), candidate('a', 'Same')];

    expect(ids(sortCandidates(forwards, 'trips', 'desc', m))).toEqual(['a', 'b']);
    expect(ids(sortCandidates(backwards, 'trips', 'desc', m))).toEqual(['a', 'b']);
    expect(ids(sortCandidates(backwards, 'name', 'asc', m))).toEqual(['a', 'b']);
    expect(ids(sortCandidates(backwards, 'name', 'desc', m))).toEqual(['a', 'b']);
    expect(ids(sortCandidates(backwards, 'lastSeen', 'asc', m))).toEqual(['a', 'b']);
  });

  it('orders status moving before idle before parked before offline', () => {
    const rows = [
      candidate('off', 'Off'),
      candidate('park', 'Park'),
      candidate('idle', 'Idle'),
      candidate('move', 'Move'),
    ];
    const m = maps(
      {
        'ident-move': { timestamp: new Date().toISOString(), speed: 50, ignition: 1 },
        'ident-idle': { timestamp: new Date().toISOString(), speed: 0, ignition: 1 },
        'ident-park': { timestamp: new Date().toISOString(), speed: 0, ignition: 0 },
      },
      {}
    );
    expect(ids(sortCandidates(rows, 'status', 'asc', m))).toEqual(['move', 'idle', 'park', 'off']);
  });
});

/**
 * Driver order for `sort=driver|driverSince`: names alphabetically, stints
 * oldest first, and blanks last in both directions — a vehicle nobody is
 * driving is not the earliest anything.
 */
describe('sortCandidates — current driver', () => {
  const anna: CurrentDriver = {
    id: 'd1',
    name: 'Anna',
    since: '2026-10-01T06:00:00.000Z',
    source: 'DEVICE_KEY',
  };
  const boris: CurrentDriver = {
    id: 'd2',
    name: 'Boris',
    since: '2026-10-02T06:00:00.000Z',
    source: 'MANUAL',
  };
  const cezary: CurrentDriver = {
    id: 'd3',
    name: 'Cezary',
    since: '2026-10-03T06:00:00.000Z',
    source: 'DEVICE_KEY',
  };

  const driverMaps = (byId: Record<string, CurrentDriver | null>) => ({
    ...maps({}, {}),
    currentDriverById: new Map(Object.entries(byId)),
  });

  const rows = [
    candidate('v1', 'Alpha'),
    candidate('v2', 'Bravo'),
    candidate('v3', 'Charlie'),
    candidate('v4', 'Delta'),
  ];
  const m = driverMaps({ v1: anna, v2: boris, v3: cezary, v4: null });

  it('orders by driver name in both directions', () => {
    expect(ids(sortCandidates(rows, 'driver', 'asc', m))).toEqual(['v1', 'v2', 'v3', 'v4']);
    expect(ids(sortCandidates(rows, 'driver', 'desc', m))).toEqual(['v3', 'v2', 'v1', 'v4']);
  });

  it('orders stints oldest first, vehicles nobody drives last', () => {
    expect(ids(sortCandidates(rows, 'driverSince', 'asc', m))).toEqual(['v1', 'v2', 'v3', 'v4']);
    expect(ids(sortCandidates(rows, 'driverSince', 'desc', m))).toEqual(['v3', 'v2', 'v1', 'v4']);
  });

  it('keeps the order total when two vehicles share a driver', () => {
    // Two pages are two queries. Without the identity tiebreak the rows that
    // tie come back in whatever order Postgres chose that time, and page 2 is
    // free to repeat one of page 1's rows and drop another.
    const shared = [candidate('v2', 'Bravo'), candidate('v1', 'Alpha')];
    const sharedMaps = driverMaps({ v1: anna, v2: anna });

    expect(ids(sortCandidates(shared, 'driver', 'asc', sharedMaps))).toEqual(['v1', 'v2']);
    expect(ids(sortCandidates(shared, 'driver', 'desc', sharedMaps))).toEqual(['v1', 'v2']);
    expect(ids(sortCandidates(shared, 'driverSince', 'asc', sharedMaps))).toEqual(['v1', 'v2']);
    expect(ids(sortCandidates(shared, 'driverSince', 'desc', sharedMaps))).toEqual(['v1', 'v2']);
  });

  it('keeps driverless rows last in both directions', () => {
    const pair = [candidate('v4', 'Delta'), candidate('v1', 'Alpha')];
    const pairMaps = driverMaps({ v1: anna, v4: null });

    expect(ids(sortCandidates(pair, 'driver', 'asc', pairMaps))).toEqual(['v1', 'v4']);
    expect(ids(sortCandidates(pair, 'driver', 'desc', pairMaps))).toEqual(['v1', 'v4']);
    expect(ids(sortCandidates(pair, 'driverSince', 'asc', pairMaps))).toEqual(['v1', 'v4']);
    expect(ids(sortCandidates(pair, 'driverSince', 'desc', pairMaps))).toEqual(['v1', 'v4']);
  });
});
