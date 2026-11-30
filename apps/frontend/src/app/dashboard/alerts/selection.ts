import { useCallback, useMemo, useState } from 'react';

/**
 * Which rows are ticked.
 *
 * Kept as a Set of ids rather than a flag on each row, because the rows are
 * server data that React Query replaces wholesale every thirty seconds — a
 * flag written onto them would be gone at the next poll.
 *
 * `visibleIds` is what the header tick-box acts on and what the selection is
 * pruned against: an alert that has been acknowledged leaves the NEW tab, and a
 * selection that still held it would claim a count the table cannot show.
 */
export function useRowSelection(visibleIds: string[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const visible = useMemo(() => new Set(visibleIds), [visibleIds]);
  const ids = useMemo(() => visibleIds.filter((id) => selected.has(id)), [visibleIds, selected]);

  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    // All or nothing against what is on screen: a partial tick means "take the
    // rest", which is what the indeterminate state on the header box promises.
    setSelected((current) => (visibleIds.every((id) => current.has(id)) ? new Set() : visible));
  }, [visibleIds, visible]);

  const clear = useCallback(() => setSelected(new Set()), []);

  return {
    /** The ticked rows that are still on screen, in the table's own order. */
    ids,
    has: useCallback((id: string) => selected.has(id), [selected]),
    isAllSelected: ids.length > 0 && ids.length === visibleIds.length,
    isSomeSelected: ids.length > 0 && ids.length < visibleIds.length,
    toggle,
    toggleAll,
    clear,
  };
}
