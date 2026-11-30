import { vehicles } from './data';
import { drivingProfileOf } from './drivingProfile';
import { type LoggedTrip, round1, tripsIn } from './periodTrips';
import { seedOf } from './window';

/**
 * Eco-driving rollups, built the way the API builds them: one score per trip,
 * and a vehicle, driver or fleet is the mean of its trips' scores over the
 * totals of those same trips (`EcoRollupService`). The trips are the
 * logbook's, so a vehicle's eco kilometres for a period are the sum of its
 * rows on the trips screen. A trailer's trips carry no score: nobody drives a
 * trailer, and it has no engine to idle, rev or burn fuel with.
 */

type EcoLevel = 'Green' | 'Yellow' | 'Red';
const ecoLevel = (s: number): EcoLevel => (s >= 80 ? 'Green' : s >= 60 ? 'Yellow' : 'Red');
const clampScore = (value: number) => Math.max(35, Math.min(99, Math.round(value)));

const COMPONENTS = ['fuel', 'idling', 'harsh', 'speeding', 'rpm'] as const;
type Component = (typeof COMPONENTS)[number];

export interface ScoredTrip {
  trip: LoggedTrip;
  score: number;
  components: Record<Component, number>;
  idleSec: number;
  harsh: { accel: number; brake: number; corner: number };
}

const towed = new Set(vehicles.filter((v) => v.assetClass === 'UNPOWERED').map((v) => v.id));

/**
 * A seeded count that grows with the trip's length and the vehicle's harsh
 * rate (`drivingProfile.ts`): a few harsh events per hundred km.
 */
const countOf = (trip: LoggedTrip, salt: string) =>
  Math.floor(
    seedOf(`${trip.id}|${salt}`) ** 2 *
      (1 + trip.distance / 50) *
      drivingProfileOf(trip.vehicleId).harshRate
  );

const habitOf = (subject: string) => 60 + seedOf(`${subject}|habit`) * 32;

/**
 * Each trip's score sits around its driver's habit, and a little around its
 * vehicle's, so the rankings have a best and a worst rather than everyone at
 * the fleet mean, and a unit scores better in its careful driver's hands. A
 * trip nobody logged into keeps the vehicle's habit alone.
 */
function scored(trip: LoggedTrip): ScoredTrip {
  const own = habitOf(trip.vehicleId);
  const habit = trip.driverId ? 0.65 * habitOf(trip.driverId) + 0.35 * own : own;
  const score = clampScore(habit + (seedOf(`${trip.id}|eco`) - 0.5) * 30);
  const components = Object.fromEntries(
    COMPONENTS.map((key) => [key, clampScore(score + (seedOf(`${trip.id}|${key}`) - 0.5) * 24)])
  ) as Record<Component, number>;
  return {
    trip,
    score,
    components,
    idleSec: Math.round(trip.duration * (0.02 + seedOf(`${trip.id}|idle`) * 0.1)),
    harsh: {
      accel: countOf(trip, 'accel'),
      brake: countOf(trip, 'brake'),
      corner: countOf(trip, 'corner'),
    },
  };
}

/**
 * One trip's eco score and harsh counts, null for a trailer's: the driving
 * violations and the objects report count the same harsh events.
 */
export const tripEco = (trip: LoggedTrip): ScoredTrip | null =>
  towed.has(trip.vehicleId) ? null : scored(trip);

const scoredIn = (from: string, to: string): ScoredTrip[] =>
  tripsIn(from, to)
    .filter((trip) => !towed.has(trip.vehicleId))
    .map(scored);

const mean = (values: number[]) =>
  values.length > 0 ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;

/** One rollup over its trips: the mean score and the trips' own totals. */
function summarize(entries: ScoredTrip[]) {
  const avgEcoScore = mean(entries.map((e) => e.score));
  const sum = (pick: (e: ScoredTrip) => number) => entries.reduce((a, e) => a + pick(e), 0);
  const distanceKm = round1(sum((e) => e.trip.distance));
  return {
    tripCount: entries.length,
    avgEcoScore,
    level: avgEcoScore === null ? null : ecoLevel(avgEcoScore),
    components: Object.fromEntries(
      COMPONENTS.map((key) => [key, mean(entries.map((e) => e.components[key]))])
    ) as Record<Component, number | null>,
    totals: {
      distanceKm,
      durationSec: sum((e) => e.trip.duration),
      idleSec: sum((e) => e.idleSec),
      harshAccelCount: sum((e) => e.harsh.accel),
      harshBrakeCount: sum((e) => e.harsh.brake),
      harshCornerCount: sum((e) => e.harsh.corner),
      fuelConsumedLiters: round1(sum((e) => e.trip.fuelUsed ?? 0)),
      // Every powered demo vehicle reports fuel, so the litres cover every kilometre.
      fuelDistanceKm: distanceKm,
    },
  };
}

function groupBy(entries: ScoredTrip[], key: (e: ScoredTrip) => string) {
  const groups = new Map<string, ScoredTrip[]>();
  for (const entry of entries) groups.set(key(entry), [...(groups.get(key(entry)) ?? []), entry]);
  return [...groups.values()];
}

const best = <T extends { avgEcoScore: number | null }>(rows: T[]) =>
  [...rows].sort((a, b) => (b.avgEcoScore ?? 0) - (a.avgEcoScore ?? 0));

export const ecoVehicles = (from: string, to: string) =>
  best(
    groupBy(scoredIn(from, to), (e) => e.trip.vehicleId).map((own) => ({
      vehicleId: own[0].trip.vehicleId,
      vehicleName: own[0].trip.vehicle.name,
      plateNumber: own[0].trip.vehicle.plateNumber,
      ...summarize(own),
    }))
  );

export const ecoDrivers = (from: string, to: string) =>
  best(
    groupBy(scoredIn(from, to), (e) => e.trip.driver?.id ?? '').map((own) => ({
      driverId: own[0].trip.driver?.id ?? null,
      driverName: own[0].trip.driver?.name ?? null,
      ...summarize(own),
    }))
  );

export function ecoFleet(from: string, to: string) {
  const ranked = ecoVehicles(from, to);
  return {
    ...summarize(scoredIn(from, to)),
    bestVehicleId: ranked[0]?.vehicleId ?? null,
    worstVehicleId: ranked.at(-1)?.vehicleId ?? null,
  };
}

/** The scored trips that began inside the window, as the eco trips route answers. */
export const ecoTrips = (from?: string | null, to?: string | null) =>
  scoredIn(from ?? '', to ?? '').map(({ trip, score }) => ({
    tripId: trip.id,
    vehicleId: trip.vehicleId,
    vehicleName: trip.vehicle.name,
    driverId: 'driverId' in trip ? trip.driverId : null,
    startTime: trip.startTime,
    endTime: trip.endTime,
    ecoScore: score,
    level: ecoLevel(score),
  }));
