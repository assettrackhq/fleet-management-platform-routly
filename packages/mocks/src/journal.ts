import { Severities, type Severity } from '@routly/shared';
import { type JournalRow, seconds, split, vehicleOf } from './journalRow';
import { buildGeofenceVisits, type VisitActivity } from './journalVisits';
import { type DemoAlert, getAlerts } from './live';
import { geofences } from './operations/geofences';
import { getVehicleEvents } from './planEvents';
import { activities } from './timeline';

export type { JournalRow };

const SEVERITY: Record<string, Severity> = { speeding: 'MEDIUM' };
const EDGE_OF: Record<string, string> = {
  TRIP_START: 'trip',
  TRIP_END: 'trip',
  IDLE_START: 'idle',
  IDLE_END: 'idle',
  SPEEDING_START: 'speeding',
  SPEEDING_END: 'speeding',
};

function fromActivity(row: (typeof activities)[number] | VisitActivity) {
  const geofenceId =
    typeof row.metrics === 'object' && 'geofenceId' in row.metrics
      ? String(row.metrics.geofenceId)
      : null;
  const site = geofenceId ? geofences.find((g) => g.id === geofenceId) : undefined;
  return {
    id: row.id,
    source: 'activity',
    type: row.type,
    vehicleId: row.vehicleId,
    Vehicle: vehicleOf(row.vehicleId),
    driverId: row.driverId,
    Driver: row.Driver,
    severity: SEVERITY[row.type] ?? 'LOW',
    begin: row.begin,
    end: row.end,
    active: row.end === null,
    durationS: seconds(row.begin, row.end),
    lat: null,
    lon: null,
    geofenceId,
    Geofence: site ? { id: site.id, name: site.name } : null,
    metrics: row.metrics as Record<string, unknown>,
    title: null,
    status: null,
    eventId: null,
    activityId: null,
    notesCount: 0,
    sensorValues: {},
  } satisfies JournalRow;
}

/**
 * The seeded week, built the first time a journal handler asks. Scanning every
 * event against every interval at module load was the largest block of the
 * demo's startup (about 0.2 s on a laptop, 0.7 s at 4x CPU) for a page most
 * visitors never open.
 */
let seeded: ReturnType<typeof seed> | undefined;
const base = () => {
  seeded ??= seed();
  return seeded;
};

function seed() {
  const visits = buildGeofenceVisits();
  const intervals = [...activities, ...visits];
  const raisedBy = new Set(getAlerts().map((alert) => alert.eventId));
  const covered = (vehicleId: string, type: string, at: string) =>
    intervals.some(
      (row) =>
        row.vehicleId === vehicleId &&
        row.type === (EDGE_OF[type] ?? type) &&
        row.begin <= at &&
        (row.end === null || row.end >= at)
    );

  const events: JournalRow[] = getVehicleEvents()
    .filter(
      (event) => !raisedBy.has(event.id) && !covered(event.vehicleId, event.type, event.timestamp)
    )
    .map((event) => ({
      id: event.id,
      source: 'event',
      type: event.type,
      vehicleId: event.vehicleId,
      Vehicle: vehicleOf(event.vehicleId),
      driverId: null,
      Driver: null,
      // As the API answers: the severity the event was raised at, which only a
      // configured type's event carries.
      severity: Severities.find((level) => level === event.data?.severity) ?? null,
      begin: event.timestamp,
      end: event.endTimestamp ?? null,
      active: false,
      durationS: event.endTimestamp ? seconds(event.timestamp, event.endTimestamp) : null,
      lat: event.lat ?? null,
      lon: event.lon ?? null,
      geofenceId: null,
      Geofence: null,
      ...split(event.data as Record<string, unknown> | null),
      title: null,
      status: null,
      eventId: null,
      activityId: null,
      notesCount: 0,
    }));

  const eventData = new Map(getVehicleEvents().map((event) => [event.id, event.data]));

  return { visits, intervals, events, eventData };
}

const alertRow = (alert: DemoAlert): JournalRow => ({
  id: alert.id,
  source: 'alert',
  type: alert.type,
  vehicleId: alert.vehicleId,
  Vehicle: vehicleOf(alert.vehicleId),
  driverId: null,
  Driver: null,
  severity: alert.severity,
  begin: alert.timestamp,
  end: alert.resolvedAt,
  active: alert.status !== 'RESOLVED',
  durationS: seconds(alert.timestamp, alert.resolvedAt),
  lat: null,
  lon: null,
  geofenceId: null,
  Geofence: null,
  metrics: {},
  title: alert.title,
  status: alert.status,
  eventId: alert.eventId,
  activityId: null,
  notesCount: 0,
  sensorValues: split(base().eventData.get(alert.eventId ?? '') as Record<string, unknown>)
    .sensorValues,
});

/** Every row, before any filter. Alert status is read live, since the demo acknowledges. */
export function journalRows(): JournalRow[] {
  const { intervals, events } = base();
  return [...intervals.map(fromActivity), ...events, ...getAlerts().map(alertRow)];
}

/** A week of geofence visits, the same objects on every call. */
export const geofenceVisitActivities = () => base().visits;
