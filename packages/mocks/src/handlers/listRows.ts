import { currentDriverByVehicle } from '../activity';
import { sortVehicles, vehicles } from '../data';
import { withIdentity } from '../data/deviceIdentity';
import { tripDrivingScore } from '../driving';
import { fleetLive } from '../live';
import { logbook } from '../timeline';
import { vehicleDevice } from '../vehicleData';
import { countNotes } from './records';
import { listOf } from './sensorRows';
import { qp, qpList, range, search } from './support';

/**
 * The demo lists' rows under a request's filters and order, before paging.
 * The list handlers page them; the neighbours handlers walk them, so
 * previous/next in the demo follows exactly the rows the table shows.
 */

/** `GET /v1/vehicles`: search, current driver, live state, and the requested order. */
export function vehicleListRows(request: Request) {
  const q = search(request);
  const driverId = qp(request, 'driverId');
  // Status and state are live facts, so the live board decides who holds them.
  const status = qp(request, 'status');
  const states = qpList(request, 'state');
  const holding =
    status || states.length
      ? new Set(fleetLive({ status, states }).vehicles.map((row) => row.id))
      : null;
  const current = currentDriverByVehicle();
  const currentOf = (vehicleId: string) => current.get(vehicleId) ?? null;
  // The route orders the list; the table does not order its own page, so
  // without this every header click in the demo would return the same rows.
  const rows = sortVehicles(
    (q
      ? vehicles.filter(
          (v) => v.name.toLowerCase().includes(q) || v.plateNumber.toLowerCase().includes(q)
        )
      : vehicles
    )
      // Who is driving, not who is paired: the open interval first, the
      // static default where none is open — the rule the API filters by.
      .filter((v) => !driverId || currentOf(v.id)?.id === driverId)
      .filter((v) => !holding || holding.has(v.id))
      .map((v) => {
        // The list position carries no mileage — only the detail does
        // (backend routes/vehicles/responses.ts). Rebuild it field by field
        // rather than spreading, so a new fixture field cannot leak in.
        const currentDriver = currentOf(v.id);
        const metadata = { deviceType: vehicleDevice(v).type, sensorCount: listOf(v).length };
        if (!v.lastPosition) return { ...withIdentity(v), currentDriver, ...metadata };
        const { lat, lon, speed, course, timestamp, ignition, fuelLevel } = v.lastPosition;
        return {
          ...withIdentity(v),
          ...metadata,
          lastPosition: { lat, lon, speed, course, timestamp, ignition, fuelLevel },
          currentDriver,
        };
      }),
    qp(request, 'sort'),
    qp(request, 'dir')
  );
  return rows;
}

/**
 * The logbook trips a request's filters keep, unordered: the list and the
 * summary both start here, so the footer total counts the rows above it.
 * The summary route takes no single `tripType` (backend
 * routes/trips/export/summary.ts), so it asks without that one.
 *
 * Where a filter comes in both forms, the list wins and the single one is
 * ignored, as the API does (routes/trips/listWhere.ts, export/summary.ts):
 * a saved view's vehicle plus a drill-down's vehicles is the drill-down,
 * not the intersection.
 */
export function tripsMatching(request: Request, { singleType = true } = {}) {
  const vehicleIds = qpList(request, 'vehicleIds');
  const vehicleId = vehicleIds.length ? null : qp(request, 'vehicleId');
  const tripTypes = qpList(request, 'tripTypes');
  const tripType = singleType && !tripTypes.length ? qp(request, 'tripType') : null;
  const driverId = qp(request, 'driverId');
  const groupId = qp(request, 'groupId');
  const minDistance = qp(request, 'minDistance');
  const { from, to } = range(request);

  const groupOf = (id: string) => vehicles.find((v) => v.id === id)?.groupId ?? null;
  return (
    logbook
      .filter((t) => (vehicleId ? t.vehicleId === vehicleId : true))
      .filter((t) => (vehicleIds.length ? vehicleIds.includes(t.vehicleId) : true))
      .filter((t) => (tripType ? t.tripType === tripType : true))
      .filter((t) => (tripTypes.length ? tripTypes.includes(t.tripType) : true))
      .filter((t) => {
        if (!driverId) return true;
        // Day rows built without a driver carry no `driverId` key at all;
        // they never match a driver filter.
        return 'driverId' in t && t.driverId === driverId;
      })
      // The demo groups are flat, so this is a direct match; the API expands
      // the subtree, which is vacuous here.
      .filter((t) => (groupId ? groupOf(t.vehicleId) === groupId : true))
      .filter((t) => (minDistance !== null ? t.distance >= Number(minDistance) : true))
      // The period, which the timeline and the trip list both send and which
      // must not be dropped — "today" and "90 days" would return the same rows.
      .filter((t) => (from ? t.startTime >= from : true))
      .filter((t) => (to ? t.startTime <= to : true))
  );
}

/** The columns `GET /v1/trips` orders by: the API's sortable set, all on `activity`. */
export const TRIP_SORTS = ['startTime', 'endTime', 'distance', 'duration', 'maxSpeed'] as const;

/** `GET /v1/trips`: the logbook filters, the period, and the requested order. */
export function tripListRows(request: Request) {
  const sort = qp(request, 'sort') ?? 'startTime';
  const dir = qp(request, 'dir') === 'asc' ? 1 : -1;
  const rows = tripsMatching(request).map((t) => ({
    ...t,
    notesCount: countNotes('trip', t.id),
  }));

  const by: Record<(typeof TRIP_SORTS)[number], (t: (typeof rows)[number]) => string | number> = {
    startTime: (t) => t.startTime,
    endTime: (t) => t.endTime ?? '',
    distance: (t) => t.distance,
    duration: (t) => t.duration,
    maxSpeed: (t) => t.maxSpeed,
  };
  const key = by[sort as (typeof TRIP_SORTS)[number]] ?? by.startTime;
  return [...rows].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    // The id closes the order, in the sort's direction, as the API's does:
    // without it a tie leaves the page boundary free to repeat or drop a row.
    if (ka === kb) return (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) * dir;
    return (ka < kb ? -1 : 1) * dir;
  });
}

/**
 * `GET /v1/trips?withDrivingScore=true`: each row of the page scored as
 * `/v1/trips/:id/driving-score` scores it, in the shape the API attaches
 * (backend routes/trips/list.ts) — null where there is no score.
 */
export function withTripScores<T extends { id: string }>(rows: T[]) {
  return rows.map((row) => {
    const s = tripDrivingScore(row.id);
    return {
      ...row,
      drivingScore: s
        ? { violations: s.violations, cost: s.cost, score: s.score, level: s.level }
        : null,
    };
  });
}
