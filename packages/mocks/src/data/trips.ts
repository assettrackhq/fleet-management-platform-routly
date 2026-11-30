import { seedOf } from '../window';
import { consumptionOf } from './fleet';

/**
 * What a trip adds up to. The trips themselves are the day plan's — see
 * `logbook` in `timeline.ts`, the demo's only trip generator.
 */

/**
 * Litres a trip burned: its distance at the vehicle's rate, give or take a
 * tenth for traffic and load — the same rate on every trip draws a perfectly
 * flat consumption line, which no fleet does. Seeded by the trip, so it stays
 * put. Null for an asset with no engine, which is what the API answers for a
 * trip without a fuel figure.
 */
export function tripFuelUsed(vehicleId: string, distance: number, tripId: string): number | null {
  const per100 = consumptionOf.get(vehicleId) ?? null;
  if (per100 === null) return null;
  const swing = 0.9 + seedOf(`${tripId}|fuel`) * 0.2;
  return Number(((distance * per100 * swing) / 100).toFixed(1));
}

interface SummedTrip {
  startTime: string;
  distance: number;
  duration: number;
  tripType: 'UNCLASSIFIED' | 'BUSINESS' | 'PERSONAL' | 'COMMUTE';
}

/** Totals over the trips given, as `GET /v1/trips/summary` answers for its filter. */
export function tripsSummary(rows: SummedTrip[]) {
  const byType: Record<string, number> = { UNCLASSIFIED: 0, BUSINESS: 0, PERSONAL: 0, COMMUTE: 0 };
  const days = new Map<
    string,
    { totalTrips: number; totalDistance: number; totalDuration: number } & Record<string, number>
  >();
  let totalDistance = 0;
  let totalDuration = 0;
  for (const t of rows) {
    byType[t.tripType]++;
    totalDistance += t.distance;
    totalDuration += t.duration;
    const day = t.startTime.slice(0, 10);
    const bucket = days.get(day) ?? {
      totalTrips: 0,
      totalDistance: 0,
      totalDuration: 0,
      UNCLASSIFIED: 0,
      BUSINESS: 0,
      PERSONAL: 0,
      COMMUTE: 0,
    };
    bucket.totalTrips++;
    bucket.totalDistance += t.distance;
    bucket.totalDuration += t.duration;
    bucket[t.tripType]++;
    days.set(day, bucket);
  }
  return {
    totalTrips: rows.length,
    totalDistance: Math.round(totalDistance),
    totalDuration,
    byType,
    series: [...days.entries()].map(([period, b]) => ({
      period,
      totalTrips: b.totalTrips,
      totalDistance: Math.round(b.totalDistance),
      totalDuration: b.totalDuration,
      byType: {
        UNCLASSIFIED: b.UNCLASSIFIED,
        BUSINESS: b.BUSINESS,
        PERSONAL: b.PERSONAL,
        COMMUTE: b.COMMUTE,
      },
    })),
  };
}
