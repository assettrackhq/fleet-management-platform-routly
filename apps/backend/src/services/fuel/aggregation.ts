import type { AggregateRow, FuelOverviewRow, FuelQualityLabel } from './types.js';
import { computeLPer100Km, mergeQuality, round } from './utils.js';

interface BuildFuelRowParams {
  groupKey: string;
  groupLabel: string;
  vehicleId?: string;
  driverId?: string | null;
  groupId?: string | null;
  date?: string;
  fuelConsumed: number;
  distance: number;
  avgFuelLevel: number | null;
  pricePerLiter?: number;
  fillCount: number;
  drainCount: number;
  suddenDrainCount: number;
  quality: FuelQualityLabel;
}

export function buildFuelRow(params: BuildFuelRowParams): FuelOverviewRow {
  const {
    groupKey,
    groupLabel,
    vehicleId,
    driverId,
    groupId,
    date,
    fuelConsumed,
    distance,
    avgFuelLevel,
    pricePerLiter,
    fillCount,
    drainCount,
    suddenDrainCount,
    quality,
  } = params;

  const lPer100Km = computeLPer100Km(fuelConsumed, distance);
  const fuelCost =
    pricePerLiter && pricePerLiter > 0 ? round(fuelConsumed * pricePerLiter, 2) : null;

  return {
    groupKey,
    groupLabel,
    vehicleId,
    driverId,
    groupId,
    date,
    fuelConsumed: round(fuelConsumed, 2),
    distance: round(distance, 2),
    lPer100Km,
    avgFuelLevel:
      avgFuelLevel !== null && avgFuelLevel !== undefined ? round(avgFuelLevel, 1) : null,
    fuelCost,
    fillCount,
    drainCount,
    suddenDrainCount,
    quality,
  };
}

function createAggregateRow(groupKey: string, groupLabel: string): AggregateRow {
  return {
    groupKey,
    groupLabel,
    fuelConsumed: 0,
    distance: 0,
    lPer100Km: null,
    avgFuelLevel: null,
    fuelCost: null,
    fillCount: 0,
    drainCount: 0,
    suddenDrainCount: 0,
    quality: 'GOOD',
    _avgSum: 0,
    _avgCount: 0,
  };
}

function finalizeAggregate(row: AggregateRow, pricePerLiter?: number): void {
  row.avgFuelLevel = row._avgCount > 0 ? round(row._avgSum / row._avgCount, 1) : null;
  row.lPer100Km = computeLPer100Km(row.fuelConsumed, row.distance);
  row.fuelCost =
    pricePerLiter && pricePerLiter > 0 ? round(row.fuelConsumed * pricePerLiter, 2) : null;
}

export function stripAggregateRow(row: AggregateRow): FuelOverviewRow {
  const { _avgSum, _avgCount, ...rest } = row;
  void _avgSum;
  void _avgCount;
  return rest;
}

export function aggregateRows(
  rowsByVehicle: FuelOverviewRow[],
  groupBy: string,
  driverLabelMap: Map<string, string>,
  groupLabelMap: Map<string, string>,
  pricePerLiter: number
): FuelOverviewRow[] {
  if (groupBy === 'vehicle') return rowsByVehicle;

  const aggregates = new Map<string, AggregateRow>();
  for (const row of rowsByVehicle) {
    let key = row.groupKey,
      label = row.groupLabel;
    if (groupBy === 'driver') {
      key = row.driverId ?? 'unassigned';
      label = row.driverId ? (driverLabelMap.get(row.driverId) ?? 'Driver') : 'Unassigned';
    } else if (groupBy === 'group') {
      key = row.groupId ?? 'ungrouped';
      label = row.groupId ? (groupLabelMap.get(row.groupId) ?? 'Group') : 'Ungrouped';
    }
    const agg = aggregates.get(key) ?? createAggregateRow(key, label);
    agg.fuelConsumed += row.fuelConsumed;
    agg.distance += row.distance;
    agg.fillCount += row.fillCount;
    agg.drainCount += row.drainCount;
    agg.suddenDrainCount += row.suddenDrainCount;
    agg.quality = mergeQuality(agg.quality, row.quality);
    if (row.avgFuelLevel !== null) {
      agg._avgSum += row.avgFuelLevel;
      agg._avgCount += 1;
    }
    aggregates.set(key, agg);
  }

  const result: FuelOverviewRow[] = [];
  for (const agg of aggregates.values()) {
    finalizeAggregate(agg, pricePerLiter);
    result.push(stripAggregateRow(agg));
  }
  return result;
}

export function computeTotals(rows: FuelOverviewRow[], pricePerLiter: number): AggregateRow {
  const totals = createAggregateRow('total', 'Total');
  for (const row of rows) {
    totals.fuelConsumed += row.fuelConsumed;
    totals.distance += row.distance;
    totals.fillCount += row.fillCount;
    totals.drainCount += row.drainCount;
    totals.suddenDrainCount += row.suddenDrainCount;
    totals.quality = mergeQuality(totals.quality, row.quality);
    if (row.avgFuelLevel !== null) {
      totals._avgSum += row.avgFuelLevel;
      totals._avgCount += 1;
    }
  }
  finalizeAggregate(totals, pricePerLiter);
  return totals;
}
