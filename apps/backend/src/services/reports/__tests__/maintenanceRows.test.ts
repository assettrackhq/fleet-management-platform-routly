import { describe, expect, it } from 'vitest';
import { currencyTotals, RowBook } from '../maintenanceRows.js';

const spend = (cost: string, currency: string, items: Array<[string, number, number]> = []) => ({
  cost,
  currency,
  items: items.map(([kind, quantity, unitPrice]) => ({ kind, quantity, unitPrice })),
});

/**
 * The MAINTENANCE report's arithmetic: one row per group and currency, sums
 * in cents, and a totals row per currency.
 */
describe('maintenance report rows', () => {
  it('keeps each currency on its own row and the group figures on the first', () => {
    const book = new RowBook();
    const truck = { groupKey: 'v1', groupLabel: 'Truck', distanceKm: 500 };
    book.group(truck).plans = 2;
    book.add(truck, spend('100.00', 'EUR'));
    book.add(truck, spend('50.00', 'SEK'));
    book.add(truck, spend('20.00', 'EUR'));

    const rows = book.finish();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ currency: 'EUR', records: 2, costTotal: 120, plans: 2 });
    expect(rows[1]).toMatchObject({ currency: 'SEK', records: 1, costTotal: 50, plans: null });
    expect(rows[1].distanceKm).toBeNull();
    // Each currency still divides by the vehicle's own kilometres.
    expect(rows[0].costPer1000km).toBe(240);
    expect(rows[1].costPer1000km).toBe(100);
  });

  it('adds money in cents, not floats', () => {
    const book = new RowBook();
    const day = { groupKey: '2026-09-01', groupLabel: '2026-09-01' };
    book.add(day, spend('0.10', 'EUR', [['PART', 1, 0.1]]));
    book.add(day, spend('0.20', 'EUR', [['PART', 1, 0.2]]));

    const [row] = book.finish();
    expect(row.costTotal).toBe(0.3);
    expect(row.costParts).toBe(0.3);
  });

  it('totals per currency, never across them', () => {
    const book = new RowBook();
    const a = { groupKey: 'a', groupLabel: 'A', distanceKm: 1000 };
    const b = { groupKey: 'b', groupLabel: 'B', distanceKm: 1000 };
    book.group(a).plans = 1;
    book.group(b).plans = 3;
    book.add(a, spend('10.10', 'EUR', [['LABOUR', 1, 10.1]]));
    book.add(b, spend('20.20', 'EUR'));
    book.add(b, spend('99.00', 'SEK'));

    const totals = currencyTotals(book.finish());
    expect(totals.map((row) => row.groupKey)).toEqual(['TOTAL:EUR', 'TOTAL:SEK']);
    expect(totals[0]).toMatchObject({ records: 2, costTotal: 30.3, costLabour: 10.1, plans: 4 });
    expect(totals[0].distanceKm).toBe(2000);
    expect(totals[0].costPer1000km).toBe(15.15);
    expect(totals[1]).toMatchObject({ records: 1, costTotal: 99, plans: null, distanceKm: null });
  });

  it('has one empty totals row when nothing was spent', () => {
    const totals = currencyTotals([]);
    expect(totals).toHaveLength(1);
    expect(totals[0]).toMatchObject({ currency: null, costTotal: 0, records: 0 });
  });
});
