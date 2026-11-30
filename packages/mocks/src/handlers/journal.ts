import { http } from 'msw';
import { keysetPage, vehicles } from '../data';
import { geofenceVisitActivities, type JournalRow, journalRows } from '../journal';
import { journalSensorStats } from '../sensorStatRows';
import { bound, json, keyset, qp, qpList } from './support';

const TRIP_TYPES = new Set(['trip', 'TRIP_START', 'TRIP_END']);

/** Newest first, then id descending: the API's order, which a cursor names a position in. */
const newestFirst = (a: JournalRow, b: JournalRow) =>
  a.begin === b.begin ? (a.id < b.id ? 1 : -1) : a.begin < b.begin ? 1 : -1;

function filterJournal(request: Request): JournalRow[] {
  const types = qpList(request, 'types');
  const sources = qpList(request, 'sources');
  const vehicleId = qp(request, 'vehicleId');
  const vehicleIds = qpList(request, 'vehicleIds');
  const groupId = qp(request, 'groupId');
  const driverId = qp(request, 'driverId');
  const severity = qp(request, 'severity');
  const active = qp(request, 'active');
  const geofenceId = qp(request, 'geofenceId');
  const withTrips = qp(request, 'withTrips') === 'true';
  const from = bound(qp(request, 'from'), 'from');
  const to = bound(qp(request, 'to'), 'to');
  const inGroup = groupId
    ? new Set(vehicles.filter((v) => v.groupId === groupId).map((v) => v.id))
    : null;

  return journalRows().filter(
    (row) =>
      (types.length ? types.includes(row.type) : withTrips || !TRIP_TYPES.has(row.type)) &&
      (!sources.length || sources.includes(row.source)) &&
      (!vehicleId || row.vehicleId === vehicleId) &&
      (!vehicleIds.length || vehicleIds.includes(row.vehicleId)) &&
      (!inGroup || inGroup.has(row.vehicleId)) &&
      (!driverId || row.driverId === driverId) &&
      (!severity || row.severity === severity) &&
      (active === null || row.active === (active === 'true')) &&
      (!geofenceId || row.geofenceId === geofenceId) &&
      (!to || row.begin <= to) &&
      (!from || row.active || (row.end ?? row.begin) >= from)
  );
}

/**
 * The events journal, and the geofence visits it carries that the activity
 * timeline does not: their detail and the per-geofence summary the
 * geofence page reads its figures off.
 *
 * Registered before the activity handlers; each answers only what it owns
 * and passes the rest on.
 */
export const journalHandlers = [
  http.get('*/v1/events/journal', ({ request }) => {
    const { cursor, limit } = keyset(request);
    const page = keysetPage(filterJournal(request).sort(newestFirst), cursor, limit);
    return json({ ...page, data: journalSensorStats(request, page.data) });
  }),
  http.get('*/v1/activities/summary', ({ request }) => {
    const geofenceId = qp(request, 'geofenceId');
    if (!geofenceId) return undefined;
    const from = bound(qp(request, 'from'), 'from');
    const visits = geofenceVisitActivities().filter(
      (row) =>
        row.metrics.geofenceId === geofenceId && (!from || row.end === null || row.end >= from)
    );
    const closed = visits.filter((row) => row.end !== null);
    const totalSeconds = closed.reduce(
      (sum, row) => sum + (Date.parse(row.end as string) - Date.parse(row.begin)) / 1000,
      0
    );
    return json({
      data: visits.length
        ? [
            {
              type: 'geofence-visit',
              count: visits.length,
              totalSeconds: Math.round(totalSeconds),
              open: visits.length - closed.length,
            },
          ]
        : [],
      total: visits.length,
    });
  }),
  http.get('*/v1/activities/:id', ({ params }) => {
    const visit = geofenceVisitActivities().find((row) => row.id === params.id);
    return visit ? json(visit) : undefined;
  }),
];
