import { addLocalDays } from './localDays';
import { logbook } from './timeline';

/**
 * What a period's rollups add up: the logbook's trips that began inside it.
 *
 * The fuel, eco-driving, driving-score and objects-report fixtures read the
 * day plan's trips through here, by the trips list's own window rule —
 * began at or after `from`, at or before `to`, an empty edge open — so every
 * rollup is a sum of rows the logbook shows. Scaling a weekly figure drawn per
 * vehicle to the window asked for would let a fuel screen report 880 km for a
 * day the logbook drove 193.
 *
 * The plan holds the last fourteen days. A window that reaches further back
 * gets nothing for the days before them: zero, not an estimate, which is what
 * the API answers for days a tracker did not report.
 */

export type LoggedTrip = (typeof logbook)[number];

const MAX_DAYS = 92;

export const round1 = (value: number) => Math.round(value * 10) / 10;

/** The trips that began inside the window, for the vehicles given (all when none). */
export function tripsIn(
  from: string,
  to: string,
  vehicleIds?: ReadonlySet<string> | null
): LoggedTrip[] {
  return logbook.filter(
    (trip) =>
      (!vehicleIds || vehicleIds.has(trip.vehicleId)) &&
      (!from || trip.startTime >= from) &&
      (!to || trip.startTime <= to)
  );
}

/** What a set of trips adds up to. Litres count only the trips with a fuel figure. */
export function totalsOf(trips: LoggedTrip[]) {
  return {
    trips: trips.length,
    distanceKm: round1(trips.reduce((sum, trip) => sum + trip.distance, 0)),
    durationSec: trips.reduce((sum, trip) => sum + trip.duration, 0),
    fuelLitres: round1(trips.reduce((sum, trip) => sum + (trip.fuelUsed ?? 0), 0)),
  };
}

export interface DayBucket {
  /** Where the day starts, in ms: the window's start plus whole calendar days. */
  start: number;
  from: string;
  to: string;
}

/**
 * A window cut into calendar days from its start, the last one ending where
 * the window does, so the days' sums are the window's. Days step by the local
 * calendar, not by 24 hours, so a window from local midnight keeps every day
 * on local midnight across a daylight-saving change. With no edges it is the
 * last fourteen days, which is what the demo has.
 */
export function dayBuckets(from: string, to: string): DayBucket[] {
  const end = Date.parse(to) || Date.now();
  const start = Date.parse(from) || addLocalDays(end, -13);
  const days: DayBucket[] = [];
  for (let time = start; days.length === 0 || time < end; ) {
    if (days.length === MAX_DAYS) break;
    const next = addLocalDays(time, 1);
    days.push({
      start: time,
      from: new Date(time).toISOString(),
      to: new Date(next >= end ? end : next - 1).toISOString(),
    });
    time = next;
  }
  return days;
}
