import type { Pagination, VehiclePosition } from '@routly/shared';
import { faker } from '../seeded';
import { statusOf, vehicles } from './fleet';
import { CENTER, iso } from './primitives';

/** Answers derived from the fixtures on request: fleet totals, pagination, tracks. */

/** The fleet summary without its per-state counts, which `live.ts` adds. */
export function fleetTotals() {
  const counts = { moving: 0, stopped: 0, idle: 0, offline: 0 };
  for (const v of vehicles) counts[statusOf(v.lastPosition)]++;
  return {
    total: vehicles.length,
    statusCounts: counts,
    dailyStats: {
      trips: vehicles.reduce((s, v) => s + (v.todayStats?.trips ?? 0), 0),
      distance: Math.round(vehicles.reduce((s, v) => s + (v.todayStats?.distance ?? 0), 0)),
      speedingEvents: vehicles.reduce((s, v) => s + (v.todayStats?.speedingCount ?? 0), 0),
      harshEvents: vehicles.reduce((s, v) => s + (v.todayStats?.harshCount ?? 0), 0),
      idleMinutes: vehicles.reduce((s, v) => s + (v.todayStats?.idleMinutes ?? 0), 0),
    },
    date: new Date().toISOString().slice(0, 10),
  };
}

export function paginate<T>(rows: T[], page = 1, limit = 20) {
  const start = (page - 1) * limit;
  const pagination: Pagination = {
    page,
    limit,
    total: rows.length,
    totalPages: Math.max(1, Math.ceil(rows.length / limit)),
  };
  return { data: rows.slice(start, start + limit), pagination };
}

/**
 * A keyset page of the fixtures: the cursor is opaque to the client and here
 * simply the offset of the next row, which is all a fixed list needs.
 */
export function keysetPage<T>(rows: T[], cursor: string | null, limit = 20) {
  const start = cursor ? Number(atob(cursor)) || 0 : 0;
  const end = start + limit;
  return {
    data: rows.slice(start, end),
    nextCursor: end < rows.length ? btoa(String(end)) : null,
  };
}

/**
 * A wander through the window asked for, ending where the vehicle is now — so
 * the vehicle page's mini-map draws the day leading up to the marker rather
 * than a squiggle somewhere beside it. Without a window, the last two hours.
 */
export function makeTrack(vehicleId: string, window: { from?: string; to?: string } = {}) {
  const base = vehicles.find((v) => v.id === vehicleId)?.lastPosition ?? CENTER;
  const toMs = window.to ? Math.min(Date.parse(window.to), Date.now()) : Date.now();
  const fromMs = window.from ? Date.parse(window.from) : toMs - 120 * 60_000;
  // Inside the window, as the API answers: a minute floor once stretched the
  // twenty minutes around a fuel fill into two hours mostly before it.
  const step = Math.max(1000, (toMs - fromMs) / 119);
  let lat = base.lat;
  let lon = (base as VehiclePosition).lon ?? CENTER.lon;
  // Walked backwards from the current position, then reversed into time order.
  const points = Array.from({ length: 120 }, (_, i) => {
    const point = {
      timestamp: iso(new Date(toMs - i * step)),
      lat,
      lon,
      speed: faker.number.int({ min: 0, max: 92 }),
      // The API always sends the course (possibly null); a point without the
      // key is a shape the server never produces.
      course: faker.number.int({ min: 0, max: 359 }),
      ignition: 1,
    };
    lat += faker.number.float({ min: -0.0026, max: 0.0026, fractionDigits: 5 });
    lon += faker.number.float({ min: -0.0026, max: 0.0026, fractionDigits: 5 });
    return point;
  }).reverse();
  return {
    vehicleId,
    from: points[0].timestamp,
    to: points[points.length - 1].timestamp,
    points,
    count: points.length,
    limited: false,
  };
}
