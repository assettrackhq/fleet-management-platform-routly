import { useMemo, useRef } from 'react';
import { useVehicles } from '@/hooks';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';

/**
 * The options of a vehicle multi-select, searched on the server: the first
 * 100 vehicles are a sample, not the fleet.
 *
 * Every vehicle the filter has named is remembered, so a selected one keeps
 * its name once the search narrows past it rather than reading back as its
 * id, and stays listed so it can be unticked.
 */
export function useVehicleOptions(selected: readonly string[]) {
  const search = useDebouncedSearch();
  const { data, isLoading } = useVehicles({
    limit: 100,
    search: search.debounced || undefined,
  });
  const seen = useRef(new Map<string, { label: string; description: string }>());

  const options = useMemo(() => {
    const list = (data?.data ?? []).map((v) => {
      seen.current.set(v.id, { label: v.name, description: v.plateNumber ?? '' });
      return { value: v.id, label: v.name, description: v.plateNumber ?? undefined };
    });
    for (const id of selected) {
      if (list.some((option) => option.value === id)) continue;
      const known = seen.current.get(id);
      list.push({ value: id, label: known?.label ?? id, description: known?.description ?? '' });
    }
    return list;
  }, [data?.data, selected]);

  return { options, isLoading, search };
}
