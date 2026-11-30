import { describe, expect, it } from 'vitest';
import type { DrivingDataset } from '../fetch.js';
import { buildDaily, buildSummary } from '../report.js';
import type { ScoreOptions } from '../score.js';

const OPTS: ScoreOptions = {
  metric: 'distance',
  bands: { excellent: 90, good: 75, average: 60 },
  minDistanceKm: 10,
};

function dataset(): DrivingDataset {
  return {
    // d1: 100 km trip, speeding w=3 over 20 km (cost 60) → score 40, poor.
    // d2: 50 km trip, clean → score 100, excellent.
    // d3: 5 km trip, clean → below gate → null, sorts last.
    trips: [
      {
        vehicleId: 'v1',
        driverId: 'd1',
        distanceKm: 100,
        durationSec: 3600,
        begin: new Date('2026-03-01T10:00:00Z'),
      },
      {
        vehicleId: 'v2',
        driverId: 'd2',
        distanceKm: 50,
        durationSec: 1800,
        begin: new Date('2026-03-01T11:00:00Z'),
      },
      {
        vehicleId: 'v3',
        driverId: 'd3',
        distanceKm: 5,
        durationSec: 300,
        begin: new Date('2026-03-01T12:00:00Z'),
      },
    ],
    violations: [
      {
        id: 'a1',
        vehicleId: 'v1',
        driverId: 'd1',
        type: 'speeding',
        severity: 'HIGH',
        tier: 2,
        weight: 3,
        value: 25,
        distanceKm: 20,
        durationSec: 600,
        lat: 55.75,
        lon: 37.61,
        endLat: 55.76,
        endLon: 37.62,
        begin: new Date('2026-03-01T10:30:00Z'),
        end: new Date('2026-03-01T10:35:00Z'),
        tripId: null,
      },
    ],
    vehicleNames: new Map([
      ['v1', { name: 'Truck 1', plateNumber: 'A001AA' }],
      ['v2', { name: 'Truck 2', plateNumber: 'A002AA' }],
      ['v3', { name: 'Truck 3', plateNumber: 'A003AA' }],
    ]),
    driverNames: new Map([
      ['d1', 'Ivan'],
      ['d2', 'Petr'],
      ['d3', 'Sidr'],
    ]),
    criterionNames: new Map([['speeding', 'Speeding']]),
  };
}

describe('buildSummary', () => {
  it('groups by driver, sorts score asc with nulls last', () => {
    const got = buildSummary({
      dataset: dataset(),
      by: 'driver',
      from: new Date('2026-03-01T00:00:00Z'),
      to: new Date('2026-03-02T00:00:00Z'),
      opts: OPTS,
      criteriaOrder: ['speeding'],
    });
    expect(got.rows.map((r) => r.id)).toEqual(['d1', 'd2', 'd3']);
    expect(got.rows[0]).toMatchObject({ name: 'Ivan', score: 40, level: 'poor', violations: 1 });
    expect(got.rows[0].criteria).toEqual({ speeding: { count: 1, amount: 20, cost: 60 } });
    expect(got.rows[2]).toMatchObject({ id: 'd3', score: null, level: null });
    expect(got.fleet).toMatchObject({ trips: 3, distanceKm: 155, violations: 1 });
    expect(got.fleet.avgScore).toBe(70);
    expect(got.criteria).toEqual([
      { slug: 'speeding', name: 'Speeding', criterion: 'speeding', colorIndex: 0, share: 1 },
    ]);
  });

  it('returns one aggregate row for by=fleet', () => {
    const got = buildSummary({
      dataset: dataset(),
      by: 'fleet',
      from: new Date('2026-03-01T00:00:00Z'),
      to: new Date('2026-03-02T00:00:00Z'),
      opts: OPTS,
      criteriaOrder: ['speeding'],
    });
    expect(got.rows).toHaveLength(1);
    expect(got.rows[0].id).toBe('fleet');
    // D=155, cost=60 → round(100×95/155) = round(61.29) = 61.
    expect(got.rows[0]).toMatchObject({ trips: 3, distanceKm: 155, violations: 1, score: 61 });
  });

  it('splits trend at the temporal midpoint from summed D and cost', () => {
    const got = buildSummary({
      dataset: dataset(),
      by: 'driver',
      from: new Date('2026-03-01T00:00:00Z'),
      to: new Date('2026-03-02T00:00:00Z'),
      opts: OPTS,
      criteriaOrder: ['speeding'],
    });
    // Midpoint is noon UTC: first half D=150 (100+50), cost=60 → 60;
    // second half D=5 → below gate → null; change null.
    expect(got.trend).toEqual({ first: 60, second: null, changePct: null });
  });
});

describe('buildDaily', () => {
  it('buckets days in the organisation timezone', () => {
    const got = buildDaily({
      dataset: dataset(),
      from: new Date('2026-03-01T00:00:00Z'),
      to: new Date('2026-03-02T00:00:00Z'),
      timeZone: 'Europe/Moscow',
      opts: OPTS,
    });
    // 10:00–12:00 UTC is 13:00–15:00 MSK: everything lands on 2026-03-01 MSK.
    expect(got.map((d) => d.date)).toEqual(['2026-03-01', '2026-03-02']);
    expect(got[0]).toMatchObject({ distanceKm: 155 });
    expect(got[0].score).toBe(61);
    expect(got[1]).toMatchObject({ distanceKm: 0, score: null, lost: {} });
  });
});
