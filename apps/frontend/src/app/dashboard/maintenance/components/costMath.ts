import type { MaintenanceCostRow } from '@/lib/api';

export interface CostTotals {
  currency: string;
  records: number;
  distanceKm: number;
  costTotal: number;
  costParts: number;
  costLabour: number;
  /** Null when nothing drove: a per-kilometre figure over zero kilometres lies. */
  per1000km: number | null;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * One totals row per currency. Money is never summed across currencies —
 * euros into dollars is the lie the backend refuses too, so the table shows
 * as many totals rows as the period spent in.
 */
export function totalsByCurrency(rows: MaintenanceCostRow[]): CostTotals[] {
  const byCurrency = new Map<string, CostTotals>();
  for (const row of rows) {
    const totals = byCurrency.get(row.currency) ?? {
      currency: row.currency,
      records: 0,
      distanceKm: 0,
      costTotal: 0,
      costParts: 0,
      costLabour: 0,
      per1000km: null,
    };
    totals.records += row.records;
    totals.distanceKm += row.distanceKm;
    totals.costTotal += row.costTotal;
    totals.costParts += row.costParts;
    totals.costLabour += row.costLabour;
    byCurrency.set(row.currency, totals);
  }
  return [...byCurrency.values()]
    .map((totals) => ({
      ...totals,
      distanceKm: round2(totals.distanceKm),
      costTotal: round2(totals.costTotal),
      costParts: round2(totals.costParts),
      costLabour: round2(totals.costLabour),
      per1000km:
        totals.distanceKm > 0 ? round2((1000 * totals.costTotal) / totals.distanceKm) : null,
    }))
    .sort((a, b) => b.costTotal - a.costTotal);
}
