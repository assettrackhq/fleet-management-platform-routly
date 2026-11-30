import { useCallback, useMemo } from 'react';
import type { RecordSort } from '@/components/records';
import type { TripType } from '@/lib/api';
import { endOfLocalDay, startOfLocalDay } from '@/lib/dates';
import { formatList, parseList, useUrlFilters } from '@/lib/urlState';
import { TRIP_SORTS, type TripSortKey } from './tripSorts';
import type { TripFiltersState } from './types';

/**
 * The URL's own shape: multi-selects flattened to comma-joined strings and
 * the table's order beside them, so a shared logbook link reads as
 * `?vehicles=a1,b2&sort=distance&dir=desc` rather than as encoded JSON.
 */
const DEFAULTS = {
  vehicles: '',
  types: '',
  from: '',
  to: '',
  group: '',
  driver: '',
  minDistance: '',
  sort: 'startTime',
  dir: 'desc',
};

/** One request's worth; the list asks for the next as it nears the end. */
const PAGE_SIZE = 50;

function toTripSort(field: string): TripSortKey {
  return (TRIP_SORTS as readonly string[]).includes(field) ? (field as TripSortKey) : 'startTime';
}

/**
 * Which rows the table is showing, as one string.
 *
 * Only the filters, never the order: re-sorting shows the same rows in
 * another arrangement, so the checked ones are still the rows the reader
 * picked. Keying the selection on the whole query made a click on a column
 * header wipe a selection of twenty.
 */
export function selectionScope(filters: TripFiltersState): string {
  return JSON.stringify([
    filters.vehicleIds,
    filters.tripTypes,
    filters.groupId,
    filters.driverId,
    filters.minDistance,
    filters.from,
    filters.to,
  ]);
}

/**
 * The logbook's filters and order, held in the URL so a link is shareable.
 * `withScore` asks the server for the per-trip score, which costs a scoring
 * pass per page, so only while the Score column is on screen.
 */
export function useTripFilters({ withScore }: { withScore: boolean }) {
  const [url, setUrl] = useUrlFilters(DEFAULTS);

  // What the filter component speaks. The conversion lives here rather than in
  // `TripFilters`, which should not have to know it is being driven by a route.
  const filters = useMemo<TripFiltersState>(
    () => ({
      vehicleIds: parseList(url.vehicles),
      tripTypes: parseList(url.types) as TripType[],
      groupId: url.group || null,
      driverId: url.driver || null,
      // The default is `''` so the param drops from the URL; a validated
      // `?minDistance=` arrives as a number.
      minDistance: typeof url.minDistance === 'number' ? url.minDistance : null,
      from: url.from || null,
      to: url.to || null,
    }),
    [url.vehicles, url.types, url.group, url.driver, url.minDistance, url.from, url.to]
  );

  const setFilters = useCallback(
    (next: TripFiltersState) =>
      setUrl({
        vehicles: formatList(next.vehicleIds) ?? '',
        types: formatList(next.tripTypes) ?? '',
        group: next.groupId ?? '',
        driver: next.driverId ?? '',
        minDistance: next.minDistance === null ? '' : String(next.minDistance),
        from: next.from ?? '',
        to: next.to ?? '',
      }),
    [setUrl]
  );

  const sort: RecordSort = useMemo(
    () => ({ field: url.sort || 'startTime', direction: url.dir === 'asc' ? 'asc' : 'desc' }),
    [url.sort, url.dir]
  );
  const setSort = useCallback(
    (next: RecordSort) => setUrl({ sort: next.field, dir: next.direction }),
    [setUrl]
  );

  const queryParams = useMemo(
    () => ({
      limit: PAGE_SIZE,
      ...(withScore && { withDrivingScore: true }),
      ...(filters.vehicleIds.length > 0 && { vehicleIds: filters.vehicleIds }),
      ...(filters.tripTypes.length > 0 && { tripTypes: filters.tripTypes }),
      ...(filters.groupId && { groupId: filters.groupId }),
      ...(filters.driverId && { driverId: filters.driverId }),
      ...(filters.minDistance !== null && { minDistance: filters.minDistance }),
      sort: toTripSort(sort.field),
      dir: sort.direction,
      // The fields hold a day; the route takes a date-time and refused the day
      // with a 400, so the filter emptied the list instead of narrowing it.
      ...(filters.from && { from: startOfLocalDay(filters.from) }),
      ...(filters.to && { to: endOfLocalDay(filters.to) }),
    }),
    [filters, sort, withScore]
  );

  return { filters, setFilters, sort, setSort, queryParams };
}
