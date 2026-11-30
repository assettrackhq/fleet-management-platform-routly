import { describe, expect, it } from 'vitest';
import type { MaintenanceCostRow } from '@/lib/api';
import { totalsByCurrency } from '../costMath';

function row(partial: Partial<MaintenanceCostRow> & { vehicleId: string }): MaintenanceCostRow {
  return {
    name: null,
    currency: 'EUR',
    distanceKm: 0,
    records: 0,
    costTotal: 0,
    costParts: 0,
    costLabour: 0,
    per1000km: null,
    ...partial,
  };
}

describe('totalsByCurrency', () => {
  it('sums rows of one currency into a single totals row', () => {
    const totals = totalsByCurrency([
      row({
        vehicleId: 'a',
        records: 2,
        distanceKm: 1000,
        costTotal: 100,
        costParts: 60,
        costLabour: 40,
      }),
      row({
        vehicleId: 'b',
        records: 1,
        distanceKm: 3000,
        costTotal: 200,
        costParts: 200,
        costLabour: 0,
      }),
    ]);
    expect(totals).toHaveLength(1);
    expect(totals[0]).toMatchObject({
      currency: 'EUR',
      records: 3,
      distanceKm: 4000,
      costTotal: 300,
      costParts: 260,
      costLabour: 40,
      per1000km: 75,
    });
  });

  it('keeps currencies apart instead of summing euros into dollars', () => {
    const totals = totalsByCurrency([
      row({ vehicleId: 'a', currency: 'EUR', records: 1, costTotal: 100 }),
      row({ vehicleId: 'b', currency: 'USD', records: 1, costTotal: 50 }),
    ]);
    expect(totals).toHaveLength(2);
    expect(totals.map((t) => t.currency).sort()).toEqual(['EUR', 'USD']);
  });

  it('leaves per-1000km empty when nothing drove', () => {
    const totals = totalsByCurrency([row({ vehicleId: 'a', costTotal: 100, distanceKm: 0 })]);
    expect(totals[0].per1000km).toBeNull();
  });

  it('rounds to cents', () => {
    const totals = totalsByCurrency([
      row({ vehicleId: 'a', distanceKm: 3, costTotal: 10, costParts: 3.333, costLabour: 6.667 }),
    ]);
    expect(totals[0].costParts + totals[0].costLabour).toBeCloseTo(10, 2);
    expect(totals[0].per1000km).toBeCloseTo(3333.33, 2);
  });
});
