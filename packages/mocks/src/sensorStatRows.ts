import type { JournalRow } from './journal';
import { requestedStats, type StatWindow, sensorStatsFor } from './sensorStats';

interface TripRow {
  id: string;
  vehicleId: string;
  duration: number;
  distance: number;
  fuelUsed?: number | null;
  tripType: string;
}

/** A page of trips with `sensorStats` when the request asked for any. */
export function tripSensorStats<T extends TripRow>(request: Request, rows: T[]): T[] {
  const keys = requestedStats(request);
  if (!keys) return rows;
  return rows.map((trip) => ({
    ...trip,
    sensorStats: sensorStatsFor(
      {
        id: trip.id,
        vehicleId: trip.vehicleId,
        durationS: trip.duration,
        distanceKm: trip.distance,
        kind: 'moving',
        fuelUsed: trip.fuelUsed ?? null,
        personal: trip.tripType === 'PERSONAL',
      },
      keys
    ),
  }));
}

const KIND: Record<string, StatWindow['kind']> = {
  trip: 'moving',
  speeding: 'moving',
  idle: 'idle',
};

/**
 * A journal row's window, as the API reads it: an activity from its begin to
 * its end or to now while open; a point event and an alert have none.
 */
function journalWindow(row: JournalRow): StatWindow {
  const window = row.end !== null || (row.active && row.source === 'activity');
  const distance = typeof row.metrics.distance === 'number' ? row.metrics.distance : 0;
  return {
    id: `${row.source}:${row.id}`,
    vehicleId: row.vehicleId,
    durationS: window ? (row.durationS ?? 0) : null,
    distanceKm: distance,
    kind: KIND[row.type] ?? 'parked',
  };
}

export function journalSensorStats(request: Request, rows: JournalRow[]) {
  const keys = requestedStats(request);
  if (!keys) return rows;
  return rows.map((row) => ({ ...row, sensorStats: sensorStatsFor(journalWindow(row), keys) }));
}
