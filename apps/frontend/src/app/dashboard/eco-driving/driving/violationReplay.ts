import type { FlatViolation } from '@/lib/violationFormat';

/**
 * Where a violation replays: the trip it began in, on the Map tab at the
 * violation's moment. Outside any recorded trip (a harsh brake in a yard) it
 * is its own activity — the feed row's id is the activity's — and that page
 * replays the minutes around it instead.
 */
export function violationReplay(row: FlatViolation) {
  const search = { tab: 'map', t: row.dateTime };
  return row.tripId
    ? { to: '/dashboard/trips/$id' as const, params: { id: row.tripId }, search }
    : { to: '/dashboard/activities/$id' as const, params: { id: row.activityId }, search };
}
