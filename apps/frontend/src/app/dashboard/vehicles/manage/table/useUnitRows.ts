import { useMemo, useState } from 'react';
import type { RecordSort } from '@/components/records';
import { useAllVehicles } from '@/hooks/useAllVehicles';
import type { UnitRow } from '../panel/types';
import { matchesSearch, sortUnits } from './unitFields';

export interface UnitFilters {
  search: string;
  group: string;
  active: 'all' | 'active' | 'inactive';
}

/** Rows drawn per step as the reader scrolls toward the end. */
const STEP = 100;

/**
 * Every unit, without pages.
 *
 * Group and active go to the server; search and order run here over the whole
 * loaded fleet, so a search is instant and an order is the fleet's, not a
 * page's. All rows are in memory but drawn a hundred at a time as the table's
 * end comes into view, which keeps a fleet of thousands responsive without a
 * virtualising library.
 *
 * note: the walk the map shares stops at ten pages of a hundred; past that the
 * count says "first thousand". A bigger page on the list endpoint is the upgrade.
 */
export function useUnitRows(filters: UnitFilters, sort: RecordSort) {
  const query = useAllVehicles({
    groupId: filters.group === 'all' ? undefined : filters.group,
    isActive: filters.active === 'all' ? undefined : filters.active === 'active',
  });
  const [shown, setShown] = useState(STEP);

  const all = useMemo(() => (query.data?.data ?? []) as UnitRow[], [query.data]);
  const rows = useMemo(
    () =>
      sortUnits(
        all.filter((row) => matchesSearch(row, filters.search)),
        sort
      ),
    [all, filters.search, sort]
  );

  return {
    all,
    rows,
    visible: rows.slice(0, shown),
    hasMore: shown < rows.length,
    showMore: () => setShown((count) => count + STEP),
    total: query.data?.total ?? 0,
    truncated: query.data?.isTruncated ?? false,
    isLoading: query.isLoading,
    error: query.error instanceof Error ? query.error.message : null,
    refetch: query.refetch,
    isFetching: query.isFetching,
  };
}
