import type { EventResponse } from '@routly/shared';
import { events, vehicles } from './data';
import { fixtureUuid } from './fixtureUuid';
import { lazy } from './lazy';
import { positionAt } from './planRoute';
import { withCaptured } from './sensorCapture';
import { activities } from './timeline';

/**
 * A vehicle's events, from the same week as its day strip.
 *
 * The seeded `events` are scattered over two weeks at random, so the vehicle
 * page read «Idle end · 7 d ago» beside a strip that idled ten minutes ago.
 * Inside the plan's week, trip, idle and speeding events are now the edges of
 * the plan's own intervals; everything else (fuel, geofences, harsh driving,
 * driver changes) and anything older than the week stays seeded.
 *
 * `events` itself is left as it is: fuel, analytics and the fleet fingerprints
 * read it, and every one of them would move.
 */

const EDGES = {
  trip: ['TRIP_START', 'TRIP_END'],
  idle: ['IDLE_START', 'IDLE_END'],
  speeding: ['SPEEDING_START', 'SPEEDING_END'],
} as const;

const PLANNED_TYPES = new Set<string>(Object.values(EDGES).flat());

type Activity = (typeof activities)[number];

const metric = (row: Activity, key: 'distance' | 'maxSpeed' | 'speedLimit') =>
  key in row.metrics ? Number((row.metrics as Record<string, number>)[key]) : 0;

function edgeData(row: Activity, edge: 'start' | 'end', begin: number, end: number) {
  const duration = Math.round((end - begin) / 1000);
  const maxSpeed = metric(row, 'maxSpeed');
  const threshold = metric(row, 'speedLimit');
  if (edge === 'start') {
    if (row.type === 'idle') return { threshold: 5 };
    if (row.type === 'speeding') {
      const speed = Math.max(threshold + 4, maxSpeed - 6);
      return { speed, threshold, excessSpeed: speed - threshold };
    }
    return {};
  }
  const at = positionAt(row.vehicleId, end);
  const common = { duration, startTimestamp: row.begin, endLat: at?.lat, endLon: at?.lon };
  if (row.type === 'speeding') {
    return { ...common, maxSpeed, threshold, maxExcessSpeed: maxSpeed - threshold };
  }
  if (row.type === 'trip') {
    const distance = metric(row, 'distance');
    return {
      ...common,
      distance,
      maxSpeed,
      avgSpeed: Math.round(distance / Math.max(duration / 3600, 1 / 60)),
      endReason: 'ignition_off',
      pointCount: Math.round(duration / 10),
    };
  }
  return common;
}

function edgeEvent(row: Activity, type: string, at: number, data: Record<string, unknown>) {
  const timestamp = new Date(at).toISOString();
  const place = positionAt(row.vehicleId, at);
  return {
    id: fixtureUuid(`evt_${row.id}_${type.toLowerCase()}`),
    vehicleId: row.vehicleId,
    type,
    timestamp,
    endTimestamp: null,
    lat: place?.lat ?? null,
    lon: place?.lon ?? null,
    data,
    createdAt: timestamp,
  } satisfies EventResponse;
}

/**
 * Built when the first handler asks. The plan's edge events and the seeded
 * ones are merged and sorted here, which was about 0.1 s of every demo start at
 * 4x CPU whether or not the visitor opened an events screen.
 */
export const getVehicleEvents = lazy((): EventResponse[] => {
  const planned: EventResponse[] = activities.flatMap((row) => {
    if (!(row.type in EDGES)) return [];
    const [startType, endType] = EDGES[row.type as keyof typeof EDGES];
    const begin = Date.parse(row.begin);
    const rows = [edgeEvent(row, startType, begin, edgeData(row, 'start', begin, begin))];
    if (row.end !== null) {
      const end = Date.parse(row.end);
      rows.push(edgeEvent(row, endType, end, edgeData(row, 'end', begin, end)));
    }
    return rows;
  });

  /** Where each vehicle's plan begins; seeded events before it stay. */
  const planStart = new Map<string, string>();
  for (const row of activities) {
    const seen = planStart.get(row.vehicleId);
    if (!seen || row.begin < seen) planStart.set(row.vehicleId, row.begin);
  }

  /** Every vehicle's events, newest first. */
  return (
    [
      ...planned,
      ...events.filter((event) => {
        const start = planStart.get(event.vehicleId);
        return !PLANNED_TYPES.has(event.type) || !start || event.timestamp < start;
      }),
    ]
      .filter((event) => vehicles.some((vehicle) => vehicle.id === event.vehicleId))
      // The sensor values an event type captures at its moment (#267).
      .map(withCaptured)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
  );
});
