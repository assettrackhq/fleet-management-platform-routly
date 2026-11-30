import type { Activity } from '@/lib/api';

/** What a logbook trip contributes to matching: when it ran, and where. */
export interface TripSpan {
  id: string;
  startTime: string;
  endTime: string;
  startAddress?: string;
  endAddress?: string;
}

/**
 * The logbook trip an interval describes.
 *
 * Matched by time: the interval and the logbook row are computed apart from the
 * same telemetry and share no id, so their ends drift by a few seconds. A trip
 * counts when the two overlap for at least half of the shorter one, and the
 * largest overlap wins. Touching ends alone never count: the trip before or
 * after this one touches it too.
 */
export function tripFor(activity: Activity, trips: TripSpan[], now = Date.now()): TripSpan | null {
  const begin = new Date(activity.begin).getTime();
  const end = activity.end ? new Date(activity.end).getTime() : now;
  let best: { trip: TripSpan; overlap: number } | null = null;
  for (const trip of trips) {
    const tripBegin = new Date(trip.startTime).getTime();
    const tripEnd = new Date(trip.endTime).getTime();
    const overlap = Math.min(end, tripEnd) - Math.max(begin, tripBegin);
    const shorter = Math.min(end - begin, tripEnd - tripBegin);
    if (overlap > 0 && overlap >= shorter / 2 && (!best || overlap > best.overlap)) {
      best = { trip, overlap };
    }
  }
  return best?.trip ?? null;
}

/**
 * Where a vehicle stood during a stop: where the trip before it ended, or
 * failing that, where the next one began. Intervals carry no address of their
 * own; the logbook geocodes the ends of each trip, and a stop is between two.
 */
export function placeOfStop(activity: Activity, trips: TripSpan[]): string | null {
  const begin = new Date(activity.begin).getTime();
  let before: TripSpan | null = null;
  let after: TripSpan | null = null;
  for (const trip of trips) {
    const tripEnd = new Date(trip.endTime).getTime();
    const tripStart = new Date(trip.startTime).getTime();
    if (tripEnd <= begin + 60_000 && (!before || tripEnd > new Date(before.endTime).getTime())) {
      before = trip;
    }
    if (tripStart >= begin && (!after || tripStart < new Date(after.startTime).getTime())) {
      after = trip;
    }
  }
  return before?.endAddress ?? after?.startAddress ?? null;
}
