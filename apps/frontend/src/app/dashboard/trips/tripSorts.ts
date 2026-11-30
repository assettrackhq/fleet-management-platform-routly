import type { TripsQueryParams } from '@/lib/api';

/**
 * The server's sort keys: a column the table sorts by names one of these.
 * The route's `?sort=` validator and the request both read this list, so a
 * newly sortable column cannot be accepted by one and dropped by the other.
 * Only columns of the trip itself: the API keysets on them, and a joined,
 * `trip_detail` or nullable column (vehicle, driver, type, from, to, fuel)
 * has no index for the cursor, so its header does not sort.
 */
export const TRIP_SORTS = [
  'startTime',
  'endTime',
  'distance',
  'duration',
  'maxSpeed',
] as const satisfies readonly NonNullable<TripsQueryParams['sort']>[];

export type TripSortKey = (typeof TRIP_SORTS)[number];
