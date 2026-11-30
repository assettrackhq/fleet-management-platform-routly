import type { CapturedSensorValues, Severity } from '@routly/shared';
import { vehicles } from './data';

/**
 * The fleet events journal (`/v1/events/journal`): activities, the events no
 * activity tells, and alerts, in one list — the same union the API builds.
 */

export interface JournalRow {
  id: string;
  source: 'activity' | 'event' | 'alert';
  type: string;
  vehicleId: string;
  Vehicle: { id: string; name: string; plateNumber: string | null };
  driverId: string | null;
  Driver: { id: string; name: string } | null;
  severity: Severity | null;
  begin: string;
  end: string | null;
  active: boolean;
  durationS: number | null;
  lat: number | null;
  lon: number | null;
  geofenceId: string | null;
  Geofence: { id: string; name: string } | null;
  metrics: Record<string, unknown>;
  title: string | null;
  status: string | null;
  eventId: string | null;
  activityId: string | null;
  notesCount: number;
  sensorValues: CapturedSensorValues;
}

/** An event's data, and the values it captured at its moment (#267) on their own. */
export function split(data: Record<string, unknown> | null | undefined) {
  const { sensorValues, ...metrics } = data ?? {};
  return { metrics, sensorValues: (sensorValues ?? {}) as CapturedSensorValues };
}

export const iso = (ms: number) => new Date(ms).toISOString();
export const seconds = (begin: string, end: string | null) =>
  Math.round(((end ? Date.parse(end) : Date.now()) - Date.parse(begin)) / 1000);

export const vehicleOf = (id: string) => {
  const vehicle = vehicles.find((row) => row.id === id);
  return { id, name: vehicle?.name ?? id, plateNumber: vehicle?.plateNumber ?? null };
};
