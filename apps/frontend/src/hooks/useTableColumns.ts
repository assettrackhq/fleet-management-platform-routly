import { useCallback, useMemo } from 'react';
import { useUpdateUserPreferences, useUserPreferences } from '@/hooks';
import { migrateFleetColumns } from '@/lib/fleetColumns';
import { legacyTableColumns } from '@/lib/legacyTableColumns';

/**
 * The columns this person keeps on one record table, stored with their other
 * preferences under the table's id.
 *
 * Empty means "all", which is also what an unset preference means — so a
 * table that gains a column shows it, rather than hiding it behind a choice
 * made before it existed. The fleet table additionally falls back to the old
 * `fleetColumns` entry once, and the violation log to its old browser-local
 * choice: the generalisation must not lose the arrangement people already
 * made, and after the first save the per-table entry wins.
 */
export function useTableColumns(tableId: string) {
  const { data: preferences } = useUserPreferences();
  const updatePreferences = useUpdateUserPreferences();

  // An entry of `null` is this table's own answer — "show them all" — so it
  // has to outrank the fallback. In one `??` chain it does not, and «Show all»
  // on the fleet table then writes the null and reads the legacy `fleetColumns`
  // straight back: a button that appears to do nothing.
  const saved = preferences?.tableColumns?.[tableId];
  // Read once per table: a fresh array each render would recompute every column below.
  const local = useMemo(() => legacyTableColumns(tableId), [tableId]);
  const legacy = tableId === 'fleet' ? preferences?.fleetColumns : local;
  const raw = saved !== undefined ? saved : legacy;
  const stored = useMemo(
    () => (tableId === 'fleet' ? migrateFleetColumns(raw ?? []) : (raw ?? [])),
    [tableId, raw]
  );

  const setColumns = useCallback(
    (next: string[]) => {
      const entry = next.length > 0 ? next : null;
      updatePreferences.mutate({
        tableColumns: { ...(preferences?.tableColumns ?? {}), [tableId]: entry },
      });
    },
    [updatePreferences, preferences?.tableColumns, tableId]
  );

  return { columns: stored, setColumns };
}
