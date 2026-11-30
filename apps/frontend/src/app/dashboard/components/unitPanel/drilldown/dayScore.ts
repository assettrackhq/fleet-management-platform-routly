import type { TripResponse } from '@/lib/api';

/** The day's driving score: each trip's, weighted by how far it went. */
export function dayScore(trips: TripResponse[]): number | null {
  let weighted = 0;
  let distance = 0;
  for (const trip of trips) {
    const score = trip.drivingScore?.score;
    if (typeof score !== 'number' || trip.distance <= 0) continue;
    weighted += score * trip.distance;
    distance += trip.distance;
  }
  return distance > 0 ? Math.round(weighted / distance) : null;
}
