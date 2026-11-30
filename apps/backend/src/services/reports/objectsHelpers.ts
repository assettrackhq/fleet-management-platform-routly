import type { ObjectsReportRow } from './types.js';

/** Vehicle with relations for report enrichment */
interface VehicleWithRelations {
  id: string;
  name: string;
  plateNumber: string | null;
  groupId: string | null;
  driverId: string | null;
  group?: { name: string } | null;
  driver?: { name: string } | null;
}

/**
 * Create empty aggregation row
 */
export function createEmptyRow(groupKey: string, groupLabel: string): ObjectsReportRow {
  return {
    groupKey,
    groupLabel,
    eventCount: 0,
    tripCount: 0,
    totalDistance: 0,
    maxSpeed: 0,
    speedingCount: 0,
    harshAccelerationCount: 0,
    harshBrakingCount: 0,
    harshCorneringCount: 0,
    idleCount: 0,
    totalIdleDuration: 0,
    fuelFillCount: 0,
    fuelDrainCount: 0,
    ecoScore: null,
    drivingScore: null,
  };
}

/**
 * Enrich row with labels and metadata from group key
 */
export function enrichRowFromGroupKey(
  row: ObjectsReportRow,
  rowGroupBy: string,
  groupKey: string,
  vehicleMap: Map<string, VehicleWithRelations>,
  groupLabelMap: Map<string, string>,
  driverLabelMap: Map<string, string>
): void {
  switch (rowGroupBy) {
    case 'VEHICLE': {
      const vehicle = vehicleMap.get(groupKey);
      if (vehicle) {
        row.groupLabel = vehicle.name;
        row.vehicleId = vehicle.id;
        row.vehicleName = vehicle.name;
        row.plateNumber = vehicle.plateNumber ?? undefined;
        row.groupId = vehicle.groupId ?? undefined;
        row.groupName = vehicle.group?.name;
        row.driverId = vehicle.driverId ?? undefined;
        row.driverName = vehicle.driver?.name;
      } else {
        row.groupLabel = groupKey;
      }
      break;
    }
    case 'VEHICLE_GROUP': {
      const label = groupKey ? groupLabelMap.get(groupKey) : undefined;
      row.groupId = groupKey || undefined;
      row.groupName = label;
      row.groupLabel = label || groupKey || 'No Group';
      break;
    }
    case 'DRIVER': {
      const label = groupKey ? driverLabelMap.get(groupKey) : undefined;
      row.driverId = groupKey || undefined;
      row.driverName = label;
      row.groupLabel = label || groupKey || 'No Driver';
      break;
    }
    case 'DATE': {
      row.date = groupKey;
      row.groupLabel = groupKey;
      break;
    }
    default:
      row.groupLabel = groupKey;
  }
}

/**
 * Calculate totals row
 */
export function calculateTotals(rows: ObjectsReportRow[]): ObjectsReportRow {
  const totals = createEmptyRow('TOTAL', 'Total');

  // Trip-count-weighted accumulation for the average eco score.
  let ecoWeightedSum = 0;
  let ecoTripCount = 0;

  for (const row of rows) {
    if (row.ecoScore !== null && row.tripCount > 0) {
      ecoWeightedSum += row.ecoScore * row.tripCount;
      ecoTripCount += row.tripCount;
    }
    totals.eventCount += row.eventCount;
    totals.tripCount += row.tripCount;
    totals.totalDistance += row.totalDistance;
    if (row.maxSpeed > totals.maxSpeed) {
      totals.maxSpeed = row.maxSpeed;
    }
    totals.speedingCount += row.speedingCount;
    totals.harshAccelerationCount += row.harshAccelerationCount;
    totals.harshBrakingCount += row.harshBrakingCount;
    totals.harshCorneringCount += row.harshCorneringCount;
    totals.idleCount += row.idleCount;
    totals.totalIdleDuration += row.totalIdleDuration;
    totals.fuelFillCount += row.fuelFillCount;
    totals.fuelDrainCount += row.fuelDrainCount;
  }

  totals.totalDistance = Math.round(totals.totalDistance * 100) / 100;
  totals.ecoScore =
    ecoTripCount > 0 ? Math.round((ecoWeightedSum / ecoTripCount) * 100) / 100 : null;

  return totals;
}
