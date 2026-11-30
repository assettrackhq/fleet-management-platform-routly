import { vehicles } from './data';
import { seedOf } from './window';

/**
 * How each vehicle is driven: how many of its trips cross the speed limit, by
 * how much and for how long, and how often it brakes, accelerates or corners
 * hard. The day plan speeds by it and the eco counts scale by it, so the
 * driving violations — and the score that falls out of them — differ per
 * vehicle instead of every vehicle speeding on every third trip.
 *
 * The first vehicle is the fleet's problem child, as it was before violations
 * moved into trips: it speeds on most trips, further and longer, so the
 * leaderboards rank it visibly last. A second one drives noticeably worse than
 * the rest; the others are seeded between careful and average.
 *
 * A trailer is towed at its tractor's speed, so it speeds like one, but has no
 * engine to be harsh with: its harsh rate is zero. The first trailer is towed
 * noticeably faster than the others.
 */

export interface DrivingProfile {
  /** Share of trips with a speeding interval, 0–1. */
  speedingShare: number;
  /** Minutes over the limit, `[min, max]`. */
  speedingMinutes: readonly [number, number];
  /** km/h over the vehicle's limit at the peak, `[min, max]`. */
  excess: readonly [number, number];
  /** Multiplier on the per-trip harsh-event counts. */
  harshRate: number;
}

const PROBLEM: DrivingProfile = {
  speedingShare: 0.8,
  speedingMinutes: [3, 5],
  excess: [15, 27],
  harshRate: 2.5,
};

const ROUGH: DrivingProfile = {
  speedingShare: 0.6,
  speedingMinutes: [2, 4],
  excess: [12, 24],
  harshRate: 1.6,
};

function seededProfile(vehicleId: string, towed: boolean): DrivingProfile {
  const care = seedOf(`${vehicleId}|driving-profile`);
  return {
    speedingShare: (towed ? 0.15 : 0.06) + care * 0.4,
    speedingMinutes: [1, 3],
    excess: [6, 22],
    harshRate: towed ? 0 : 0.5 + seedOf(`${vehicleId}|harsh-rate`),
  };
}

const ROUGH_TOW: DrivingProfile = { ...ROUGH, speedingShare: 0.55, harshRate: 0 };

/** The vehicle that ranks last on driving, and the one that drives roughly. */
export const PROBLEM_VEHICLE_ID = vehicles[0]?.id;
const ROUGH_VEHICLE_ID = vehicles[5]?.id;
const ROUGH_TOW_ID = vehicles.find((v) => v.assetClass === 'UNPOWERED')?.id;

const profiles = new Map(
  vehicles.map((v) => {
    if (v.id === PROBLEM_VEHICLE_ID) return [v.id, PROBLEM];
    if (v.id === ROUGH_VEHICLE_ID) return [v.id, ROUGH];
    if (v.id === ROUGH_TOW_ID) return [v.id, ROUGH_TOW];
    return [v.id, seededProfile(v.id, v.assetClass === 'UNPOWERED')];
  })
);

export const drivingProfileOf = (vehicleId: string): DrivingProfile =>
  profiles.get(vehicleId) ?? seededProfile(vehicleId, false);

const MIN_MS = 60_000;
const sec = (ms: number) => Math.round(ms / 1000) * 1000;

/**
 * The speeding interval of a trip that began at `at` and lasts `minutes`, when
 * its draw falls inside the profile's share: mid-trip, over the vehicle's own
 * limit (a "speeding" at 70 under a 90 limit reads as a broken calculator),
 * and ending well before the trip does.
 */
export function speedingIn(
  profile: DrivingProfile,
  draw: () => number,
  at: number,
  minutes: number,
  speedLimit: number
): { begin: number; end: number; maxSpeed: number } | null {
  if (draw() >= profile.speedingShare) return null;
  const within = ([min, max]: readonly [number, number]) => min + draw() * (max - min);
  const begin = sec(at + (minutes / 2) * MIN_MS);
  const maxSpeed = Math.round(speedLimit + within(profile.excess));
  const over = Math.min(within(profile.speedingMinutes), minutes / 2 - 1);
  return { begin, end: sec(begin + over * MIN_MS), maxSpeed };
}
