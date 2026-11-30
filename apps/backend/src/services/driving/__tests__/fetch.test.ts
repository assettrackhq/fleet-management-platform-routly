import { describe, expect, it } from 'vitest';
import { toViolation } from '../fetch.js';
import type { ViolationSqlRow } from '../queries.js';

/**
 * A stored Activity row as a violation: only rows the engine scored
 * count. A `speeding` interval closed before the fleet switched scoring on
 * has no weight — it is history, not a free violation.
 */

function row(overrides: Partial<ViolationSqlRow> = {}): ViolationSqlRow {
  return {
    id: 'a1',
    vehicleId: 'v1',
    driverId: null,
    type: 'speeding',
    severity: 'HIGH',
    begin: new Date('2026-03-01T10:30:00Z'),
    end: new Date('2026-03-01T10:35:00Z'),
    tier: '2',
    weight: '3',
    value: '25',
    distance: '20',
    duration: '300',
    startLat: '55.751',
    startLon: null,
    endLat: null,
    endLon: null,
    tripId: null,
    ...overrides,
  };
}

describe('toViolation', () => {
  it('leaves out a row with no weight instead of counting it at zero', () => {
    expect(toViolation(row({ weight: null, tier: null, value: null }))).toBeNull();
  });

  it('reads a scored row from its metrics fields', () => {
    expect(toViolation(row())).toMatchObject({
      tier: 2,
      weight: 3,
      value: 25,
      distanceKm: 20,
      durationSec: 300,
      lat: 55.751,
      lon: null,
    });
  });

  it('carries the trip the violation began in, for opening its replay', () => {
    expect(toViolation(row({ tripId: 't1' }))?.tripId).toBe('t1');
    expect(toViolation(row())?.tripId).toBeNull();
  });

  it('keeps a weight of zero — scored, and scored as free', () => {
    expect(toViolation(row({ weight: '0' }))?.weight).toBe(0);
  });
});
