import type { FuelOverviewRow, FuelTimeseriesPoint } from '@/lib/api';

// The fuel screens and the alerts list read these from here.
export { getDefaultRange, toIsoRange } from '@/lib/dates';

/** A vehicle's series in the shape the fleet charts and figures read. */
export function asOverviewRows(points: FuelTimeseriesPoint[]): FuelOverviewRow[] {
  return points.map((point) => ({
    ...point,
    groupKey: point.bucket,
    groupLabel: point.bucket,
    quality: 'GOOD',
  }));
}

/** The figures over a whole series, as the overview reports its totals. */
export function totalsOf(rows: FuelOverviewRow[]): FuelOverviewRow | null {
  if (rows.length === 0) return null;
  const sum = (pick: (row: FuelOverviewRow) => number) => rows.reduce((a, r) => a + pick(r), 0);
  const fuelConsumed = sum((r) => r.fuelConsumed);
  const distance = sum((r) => r.distance);
  const levels = rows.flatMap((r) => (r.avgFuelLevel === null ? [] : [r.avgFuelLevel]));
  const costs = rows.flatMap((r) => (r.fuelCost === null ? [] : [r.fuelCost]));
  return {
    groupKey: 'TOTAL',
    groupLabel: 'Total',
    fuelConsumed,
    distance,
    lPer100Km: distance > 0 && fuelConsumed > 0 ? (fuelConsumed / distance) * 100 : null,
    avgFuelLevel: levels.length
      ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length)
      : null,
    fuelCost: costs.length ? costs.reduce((a, b) => a + b, 0) : null,
    fillCount: sum((r) => r.fillCount),
    drainCount: sum((r) => r.drainCount),
    suddenDrainCount: sum((r) => r.suddenDrainCount),
    quality: 'GOOD',
  };
}
