import { tripEco } from '../eco';
import { fixtureUuid } from '../fixtureUuid';
import type { LoggedTrip } from '../periodTrips';
import { positionAt } from '../planRoute';
import { activities, logbook } from '../timeline';
import { seedOf } from '../window';
import type { DrivingViolation } from './fixtures';

/**
 * Each logbook trip's violations, placed inside the trip and seeded by it.
 *
 * Speeding is the day plan's own speeding interval, so the timeline, the
 * violation feed and the trip's score name the same minute and the same peak.
 * Harsh manoeuvres are the counts the eco-driving screen gives the trip, each
 * at a seeded moment of it. A trailer speeds at its tractor's speed but has
 * no engine to be harsh with, so its trips carry speeding only.
 *
 * Violations drawn at random hours of the fortnight could fall while the
 * vehicle was parked, and a trip's score would disagree with the violations
 * listed for its window.
 */

const SECOND = 1000;

const severityOf = (weight: number): DrivingViolation['severity'] =>
  weight >= 3 ? 'HIGH' : weight === 2 ? 'MEDIUM' : 'LOW';

/** The speeding intervals of the plan, by vehicle. */
const speedingByVehicle = new Map<string, typeof activities>();
for (const span of activities) {
  if (span.type !== 'speeding' || span.end === null) continue;
  speedingByVehicle.set(span.vehicleId, [...(speedingByVehicle.get(span.vehicleId) ?? []), span]);
}

function located(vehicleId: string, begin: number, end: number) {
  const from = positionAt(vehicleId, begin);
  const to = end > begin ? positionAt(vehicleId, end) : from;
  return {
    lat: from?.lat ?? null,
    lon: from?.lon ?? null,
    endLat: end > begin ? (to?.lat ?? null) : null,
    endLon: end > begin ? (to?.lon ?? null) : null,
  };
}

function speeding(trip: LoggedTrip): DrivingViolation[] {
  const start = Date.parse(trip.startTime);
  const end = Date.parse(trip.endTime);
  return (speedingByVehicle.get(trip.vehicleId) ?? [])
    .filter((span) => {
      const at = Date.parse(span.begin);
      return at >= start && at < end;
    })
    .map((span, i) => {
      const begin = Date.parse(span.begin);
      // A speeding interval is the trip's; it does not outlast it.
      const until = Math.min(Date.parse(span.end ?? span.begin), end);
      const metrics = span.metrics as { maxSpeed?: number; speedLimit?: number };
      const peak = metrics.maxSpeed ?? 0;
      const excess = peak - (metrics.speedLimit ?? 90);
      const weight = excess >= 17 ? 3 : excess >= 11 ? 2 : 1;
      const durationSec = Math.round((until - begin) / SECOND);
      return {
        id: fixtureUuid(`dvr-${trip.id}-s${i}`),
        tripId: trip.id,
        vehicleId: trip.vehicleId,
        driverId: 'driverId' in trip ? (trip.driverId ?? null) : null,
        criterion: 'speeding' as const,
        value: excess,
        severity: severityOf(weight),
        tier: weight - 1,
        weight,
        distanceKm: Math.round((peak * durationSec) / 360) / 10,
        durationSec,
        ...located(trip.vehicleId, begin, until),
        begin: span.begin,
      };
    });
}

const HARSH = [
  ['harsh-acceleration', 'accel'],
  ['harsh-braking', 'brake'],
  ['harsh-cornering', 'corner'],
] as const;

function harsh(trip: LoggedTrip): DrivingViolation[] {
  const eco = tripEco(trip);
  if (!eco) return [];
  const start = Date.parse(trip.startTime);
  const seconds = Math.max(1, trip.duration - 1);
  return HARSH.flatMap(([criterion, key]) =>
    Array.from({ length: eco.harsh[key] }, (_, i) => {
      const seed = (salt: string) => seedOf(`${trip.id}|${criterion}|${i}|${salt}`);
      // Strictly inside the trip: after it starts, before it ends.
      const begin = start + (1 + Math.floor(seed('at') * seconds)) * SECOND;
      const weight = seed('weight') < 0.7 ? 1 : 2;
      return {
        id: fixtureUuid(`dvr-${trip.id}-${key}${i}`),
        tripId: trip.id,
        vehicleId: trip.vehicleId,
        driverId: 'driverId' in trip ? (trip.driverId ?? null) : null,
        criterion,
        value: Math.round((0.4 + seed('value') * 1.2) * 100) / 100,
        severity: severityOf(weight),
        tier: weight - 1,
        weight,
        distanceKm: 0,
        durationSec: 1 + Math.floor(seed('duration') * 4),
        ...located(trip.vehicleId, begin, begin),
        begin: new Date(begin).toISOString(),
      };
    })
  );
}

/** Every violation of every logbook trip, by vehicle, newest first. */
export function violationsByVehicle(): Map<string, DrivingViolation[]> {
  const byVehicle = new Map<string, DrivingViolation[]>();
  for (const trip of logbook) {
    const own = byVehicle.get(trip.vehicleId) ?? [];
    own.push(...speeding(trip), ...harsh(trip));
    byVehicle.set(trip.vehicleId, own);
  }
  for (const own of byVehicle.values()) own.sort((a, b) => b.begin.localeCompare(a.begin));
  return byVehicle;
}
