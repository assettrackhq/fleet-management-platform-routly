import { useCallback, useMemo } from 'react';
import { type DayRange, presetRange } from '@/components/vehicle/period';
import type { VehicleTab } from '@/components/vehicle/tabs';
import { toIsoRange } from '@/lib/dates';
import { useUrlFilters } from '@/lib/urlState';

interface VehiclePageSearch {
  tab: string;
  from: string;
  to: string;
}

/**
 * The tab and the period, kept in the URL (`?tab=&from=&to=`) so a link to
 * "this truck's fuel last week" is a link. Defaults stay out of the address:
 * `/dashboard/vehicles/$id` is the overview for today.
 */
export function useVehiclePage() {
  // Computed once: `useUrlFilters` prunes against it, and a default that moved
  // between renders would re-navigate on every pass.
  const defaults = useMemo<VehiclePageSearch>(
    () => ({ tab: 'overview', ...presetRange('today') }),
    []
  );
  const [search, setSearch] = useUrlFilters(defaults);

  const range = useMemo<DayRange>(
    () => ({ from: search.from, to: search.to }),
    [search.from, search.to]
  );
  const isoRange = useMemo(() => toIsoRange(range.from, range.to), [range]);

  // Stable setters: the overview's blocks hold them, and a new function each
  // render would rebuild the board.
  const setTab = useCallback((tab: VehicleTab) => setSearch({ tab }), [setSearch]);
  const setRange = useCallback((next: DayRange) => setSearch(next), [setSearch]);

  return { tab: search.tab, setTab, range, isoRange, setRange };
}
