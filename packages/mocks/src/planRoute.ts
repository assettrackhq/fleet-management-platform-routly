import { CENTER, stillTrack, vehicles } from './data';
import { seeded } from './dayPlan';
import { activities } from './timeline';

/**
 * Where each vehicle was during its planned week: a route that moves during the
 * plan's trips and stands still while it idles or parks, ending where the
 * vehicle is now.
 *
 * The mini-map lights a trip's stretch of track when its day row is hovered,
 * so the track has to move exactly when the day strip says the vehicle did —
 * a random walk lit up "the 09:40 trip" somewhere in the middle of a parking.
 * Walked backwards from the last position, like the plan's tail, and seeded
 * per vehicle rather than drawn from `faker`.
 */

interface Waypoint {
  t: number;
  lat: number;
  lon: number;
  moving: boolean;
}

/** Points drawn per trip; enough for a curve, few enough for a week. */
const SEGMENTS = 8;
/** How far from where it is now a vehicle may have wandered, in km. */
const HOME_RADIUS_KM = 18;
const KM_PER_DEG = 111;

function hash(text: string): number {
  let value = 2_166_136_261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16_777_619);
  return value >>> 0;
}

function offset(lat: number, lon: number, bearing: number, km: number) {
  const dLat = (Math.cos(bearing) * km) / KM_PER_DEG;
  const dLon = (Math.sin(bearing) * km) / (KM_PER_DEG * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lon: lon + dLon };
}

function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dLat = (a.lat - b.lat) * KM_PER_DEG;
  const dLon = (a.lon - b.lon) * KM_PER_DEG * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

function bearingTo(from: { lat: number; lon: number }, to: { lat: number; lon: number }) {
  const dLat = to.lat - from.lat;
  const dLon = (to.lon - from.lon) * Math.cos((from.lat * Math.PI) / 180);
  return Math.atan2(dLon, dLat);
}

function buildRoute(vehicleId: string): Waypoint[] {
  const vehicle = vehicles.find((candidate) => candidate.id === vehicleId);
  const home = vehicle?.lastPosition ?? CENTER;
  const lastSeen = vehicle?.lastPosition ? Date.parse(vehicle.lastPosition.timestamp) : Date.now();
  const random = seeded(hash(vehicleId));
  const spans = activities
    .filter((row) => row.vehicleId === vehicleId && row.type !== 'speeding')
    .sort((a, b) => b.begin.localeCompare(a.begin));

  let here = { lat: home.lat, lon: home.lon };
  const points: Waypoint[] = [];
  for (const span of spans) {
    const begin = Date.parse(span.begin);
    const end = span.end === null ? Math.max(begin, lastSeen) : Date.parse(span.end);
    if (span.type !== 'trip') {
      points.push({ t: end, ...here, moving: false }, { t: begin, ...here, moving: false });
      continue;
    }
    // Straight-line reach of a city trip: well under its road distance.
    const distance = ('distance' in span.metrics ? span.metrics.distance : undefined) ?? 5;
    const km = Math.min(14, Math.max(1.5, distance * 0.4));
    let bearing = random() * 2 * Math.PI;
    if (distanceKm(offset(here.lat, here.lon, bearing, km), home) > HOME_RADIUS_KM) {
      bearing = bearingTo(here, home) + (random() - 0.5);
    }
    const start = offset(here.lat, here.lon, bearing, km);
    const bend = (random() - 0.5) * 0.35 * km;
    for (let i = 0; i <= SEGMENTS; i++) {
      const f = i / SEGMENTS;
      const along = {
        lat: here.lat + (start.lat - here.lat) * f,
        lon: here.lon + (start.lon - here.lon) * f,
      };
      const point = offset(
        along.lat,
        along.lon,
        bearing + Math.PI / 2,
        // A gentle bow plus a jog at each point: streets, not a compass arc.
        Math.sin(Math.PI * f) * bend + (i > 0 && i < SEGMENTS ? (random() - 0.5) * 0.12 * km : 0)
      );
      points.push({ t: end - f * (end - begin), ...point, moving: i > 0 && i < SEGMENTS });
    }
    here = start;
  }
  return points.reverse();
}

const routes = new Map<string, Waypoint[]>();

function routeOf(vehicleId: string): Waypoint[] {
  let route = routes.get(vehicleId);
  if (!route) {
    route = buildRoute(vehicleId);
    routes.set(vehicleId, route);
  }
  return route;
}

const degrees = (radians: number) => Math.round(((radians * 180) / Math.PI + 360) % 360);

/**
 * Where the plan puts a vehicle at a moment, between the two waypoints around
 * it, and which way it faces — the way it last moved, when it stands. Null
 * before the plan's week.
 */
export function routeAt(vehicleId: string, at: number) {
  const route = routeOf(vehicleId);
  if (!route.length || at < route[0].t) return null;
  // The last waypoint at or before `at`, by bisection: the log asks per message.
  let low = 0;
  let high = route.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (route[middle].t <= at) low = middle;
    else high = middle - 1;
  }
  const from = route[low];
  const to = route[low + 1] ?? from;
  const f = to.t > from.t ? (at - from.t) / (to.t - from.t) : 0;
  let course = 0;
  for (let i = low; i >= 0; i--) {
    const next = route[i + 1];
    if (next && distanceKm(route[i], next) > 0.001) {
      course = degrees(bearingTo(route[i], next));
      break;
    }
  }
  return {
    lat: Number((from.lat + (to.lat - from.lat) * f).toFixed(5)),
    lon: Number((from.lon + (to.lon - from.lon) * f).toFixed(5)),
    course,
  };
}

/** Where the plan puts a vehicle at a moment, or null outside its week. */
export function positionAt(vehicleId: string, at: number): { lat: number; lon: number } | null {
  const place = routeAt(vehicleId, at);
  return place && { lat: place.lat, lon: place.lon };
}

/**
 * `GET /v1/vehicles/:id/track` from the plan. A window inside the week with no
 * movement in it is the vehicle standing still at its planned place; null only
 * outside the week (a seeded trip older than it), which the caller answers.
 */
export function planTrack(vehicleId: string, window: { from?: string; to?: string }) {
  const towed = vehicles.find((v) => v.id === vehicleId)?.assetClass === 'UNPOWERED';
  const toMs = window.to ? Math.min(Date.parse(window.to), Date.now()) : Date.now();
  const fromMs = window.from ? Date.parse(window.from) : toMs - 120 * 60_000;
  const inside = routeOf(vehicleId).filter((point) => point.t >= fromMs && point.t <= toMs);
  if (!inside.some((point) => point.moving)) {
    // Parked or idling inside the week: standing where the plan left it.
    const place = positionAt(vehicleId, fromMs) ?? positionAt(vehicleId, toMs);
    return place && stillTrack(vehicleId, { from: fromMs, to: toMs }, place);
  }

  const random = seeded(hash(vehicleId) ^ Math.floor(fromMs / 60_000));
  const points = inside.map((point, i) => {
    const next = inside[i + 1] ?? point;
    const hours = Math.max((next.t - point.t) / 3_600_000, 1 / 3600);
    const cruise = (distanceKm(point, next) / hours) * 1.3;
    return {
      timestamp: new Date(point.t).toISOString(),
      lat: Number(point.lat.toFixed(5)),
      lon: Number(point.lon.toFixed(5)),
      speed: point.moving ? Math.round(Math.min(cruise * (0.8 + random() * 0.4), 125)) : 0,
      course: degrees(bearingTo(point, next)),
      ignition: point.moving && !towed ? 1 : 0,
    };
  });
  return {
    vehicleId,
    from: points[0].timestamp,
    to: points[points.length - 1].timestamp,
    points,
    count: points.length,
    limited: false,
  };
}
