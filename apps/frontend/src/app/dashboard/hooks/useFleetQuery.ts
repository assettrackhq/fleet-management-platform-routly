import { useCallback, useMemo } from 'react';
import { stateFilterOf, stateSlugs } from '@/lib/liveStates';
import { formatList, useUrlFilters } from '@/lib/urlState';
import type { SortState } from '../components';
import { useSearchDraft } from './useSearchDraft';

/**
 * Everything the fleet screen is asking, as one URL-backed object.
 *
 * `sort` and `dir` are two fields rather than the `SortState` the table uses,
 * because a query string has no place for a nested object and `?sort=fuel&dir=desc`
 * is readable in a way that an encoded one is not.
 */
const QUERY_DEFAULTS = {
  search: '',
  state: 'all',
  // Read, never written: links from before the state filter still filter.
  status: 'all',
  group: 'all',
  sort: 'name',
  dir: 'asc' as 'asc' | 'desc',
  page: 1,
};

/** The fleet screen's URL-backed filters, search draft, order and page. */
export function useFleetQuery() {
  const [query, setUrlQuery] = useUrlFilters(QUERY_DEFAULTS);
  const { groupFilter, debouncedSearch } = {
    groupFilter: query.group,
    debouncedSearch: query.search,
  };
  const stateFilter = useMemo(
    () => stateFilterOf(query.state, query.status),
    [query.state, query.status]
  );
  // Every write carries the states comma-joined: a repeated `?state=a&state=b`
  // reads as an array, which the router would otherwise write back as JSON.
  const stateParam = formatList(stateSlugs(query.state)) ?? 'all';
  const setQuery = useCallback(
    (patch: Partial<typeof QUERY_DEFAULTS>) => setUrlQuery({ state: stateParam, ...patch }),
    [setUrlQuery, stateParam]
  );

  const commitSearch = useCallback(
    (next: string) => setQuery({ search: next, page: 1 }),
    [setQuery]
  );
  const [search, setSearch] = useSearchDraft(query.search, commitSearch);

  // Writing the state retires an old `?status=`, so the two cannot disagree.
  const setStateFilter = useCallback(
    (next: string[]) => setQuery({ state: formatList(next) ?? 'all', status: 'all', page: 1 }),
    [setQuery]
  );
  const setGroupFilter = useCallback(
    (next: string) => setQuery({ group: next, page: 1 }),
    [setQuery]
  );
  const setPage = useCallback((next: number) => setQuery({ page: next }), [setQuery]);

  // The table speaks `{ field, direction }`; a query string cannot hold an
  // object, so the URL carries the two halves and they are rejoined here. A
  // retired sort (a sensor channel, a dropped aggregate) falls back to name
  // order rather than 400ing the list on an old link.
  const sort = useMemo<SortState>(() => {
    const fields = [
      'name',
      'status',
      'lastSeen',
      'speed',
      'trips',
      'distance',
      'driver',
      'driverSince',
    ] as const;
    const field = (fields as readonly string[]).includes(query.sort)
      ? (query.sort as SortState['field'])
      : 'name';
    return { field, direction: query.dir === 'desc' ? 'desc' : 'asc' };
  }, [query.sort, query.dir]);
  const setSort = useCallback(
    (next: SortState) => setQuery({ sort: next.field, dir: next.direction }),
    [setQuery]
  );

  return {
    page: query.page,
    groupFilter,
    debouncedSearch,
    stateFilter,
    search,
    setSearch,
    setStateFilter,
    setGroupFilter,
    setPage,
    sort,
    setSort,
  };
}
