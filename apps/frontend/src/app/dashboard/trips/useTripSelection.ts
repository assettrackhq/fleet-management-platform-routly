import { useCallback, useEffect, useState } from 'react';

/**
 * Checked rows for bulk actions, as a set of ids.
 *
 * A new filter set is a new list: the selection names rows, not positions,
 * and checked rows outside the new scope would classify strangers — so the
 * caller passes a fingerprint of the current query, and any change to it
 * clears the set. Loading more pages keeps it: the query is the same.
 */
export function useTripSelection(resetKey: string, pageIds: string[]) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // biome-ignore lint/correctness/useExhaustiveDependencies: the key is the trigger
  useEffect(() => {
    setSelectedIds(new Set());
  }, [resetKey]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectPage = useCallback(() => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (pageIds.every((id) => next.has(id))) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }, [pageIds]);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  return { selectedIds, toggleSelect, toggleSelectPage, clearSelection };
}
