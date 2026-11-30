import { lazy } from '../lazy';
import { DRIVING_CRITERIA, getBase, inScope, type Scope, violationInRange } from './fixtures';

/** The violation feed with its cursor codec, and the map pins. */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/**
 * Unpadded base64url over ASCII (cursors are `ISO-date|id`), shared with the
 * violations handler so the preview pages exactly what the tests page.
 * Hand-rolled because this package also ships to runtimes without Buffer.
 */
export function encodeDrivingCursor(raw: string): string {
  const bytes = Array.from(raw, (ch) => ch.charCodeAt(0));
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const triple = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(triple >> 18) & 63] + B64[(triple >> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(triple >> 6) & 63];
    if (i + 2 < bytes.length) out += B64[triple & 63];
  }
  return out;
}

export function decodeDrivingCursor(cursor: string): { begin: string; id: string } | null {
  const sextets = Array.from(cursor, (ch) => B64.indexOf(ch)).filter((n) => n >= 0);
  let out = '';
  for (let i = 0; i + 1 < sextets.length; i += 4) {
    const quad =
      (sextets[i] << 18) |
      (sextets[i + 1] << 12) |
      ((i + 2 < sextets.length ? sextets[i + 2] : 0) << 6) |
      (i + 3 < sextets.length ? sextets[i + 3] : 0);
    out += String.fromCharCode((quad >> 16) & 255);
    if (i + 2 < sextets.length) out += String.fromCharCode((quad >> 8) & 255);
    if (i + 3 < sextets.length) out += String.fromCharCode(quad & 255);
  }
  const [begin, id] = out.split('|');
  return begin && id ? { begin, id } : null;
}

const byName = lazy(() => new Map(getBase().map((b) => [b.vehicleId, b])));
const driverNames = lazy(() => new Map(getBase().map((b) => [b.driverId, b.driverName])));

export function drivingViolations(from: string, to: string, scope: Scope = {}) {
  return getBase()
    .filter((b) => inScope(b, scope))
    .flatMap((b) => b.violations)
    .filter((v) => violationInRange(v, from, to, scope))
    .sort((a, b) => b.begin.localeCompare(a.begin) || (a.id < b.id ? 1 : -1))
    .map((v) => {
      const base = byName().get(v.vehicleId);
      return {
        id: v.id,
        dateTime: v.begin,
        vehicle: { id: v.vehicleId, name: base?.name ?? null },
        driver: v.driverId ? { id: v.driverId, name: driverNames().get(v.driverId) ?? null } : null,
        criterion: {
          slug: v.criterion,
          name: DRIVING_CRITERIA.find((c) => c.slug === v.criterion)?.name ?? v.criterion,
        },
        value: v.value,
        severity: v.severity,
        tier: v.tier,
        place: null as string | null,
        to: v.endLat != null && v.endLon != null ? { lat: v.endLat, lon: v.endLon } : null,
        from: v.lat != null && v.lon != null ? { lat: v.lat, lon: v.lon } : null,
        weight: v.weight,
        cost: v.weight * Math.max(v.distanceKm, 0.1),
        durationSec: v.durationSec,
        distanceKm: v.distanceKm,
        endTime: v.begin,
        activityId: v.id,
        tripId: v.tripId,
      };
    });
}

export function drivingMap(from: string, to: string, scope: Scope = {}) {
  const pins = new Map<
    string,
    { lat: number; lon: number; count: number; severity: 'LOW' | 'MEDIUM' | 'HIGH' }
  >();
  const rank = { LOW: 0, MEDIUM: 1, HIGH: 2 } as const;
  let total = 0;
  for (const b of getBase().filter((item) => inScope(item, scope))) {
    for (const v of b.violations) {
      if (!violationInRange(v, from, to, scope)) continue;
      total += 1;
      if (v.lat == null || v.lon == null) continue;
      const lat = Math.round(v.lat * 1000) / 1000;
      const lon = Math.round(v.lon * 1000) / 1000;
      const key = `${lat},${lon}`;
      const pin = pins.get(key);
      if (!pin) pins.set(key, { lat, lon, count: 1, severity: v.severity });
      else {
        pin.count += 1;
        if (rank[v.severity] > rank[pin.severity]) pin.severity = v.severity;
      }
    }
  }
  return { pins: [...pins.values()], total };
}
