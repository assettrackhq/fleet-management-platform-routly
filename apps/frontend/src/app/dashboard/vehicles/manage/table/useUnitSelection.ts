import { useMemo, useState } from 'react';
import type { UnitRow } from '../panel/types';
import type { UnitSelection } from './columns';

/**
 * The ticked rows, for the bulk actions. "All" means every row the filters
 * and search leave, not only the ones drawn so far; a unit filtered out of
 * view drops out of the selection with it.
 */
export function useUnitSelection(rows: UnitRow[]) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());

  return useMemo(() => {
    const selected = rows.filter((row) => ids.has(row.id));
    const all = rows.length > 0 && selected.length === rows.length;
    const selection: UnitSelection & { selected: UnitRow[]; clear: () => void } = {
      selected,
      all,
      some: selected.length > 0,
      has: (id) => ids.has(id),
      toggle: (id) =>
        setIds((previous) => {
          const next = new Set(previous);
          if (!next.delete(id)) next.add(id);
          return next;
        }),
      toggleAll: () => setIds(all ? new Set() : new Set(rows.map((row) => row.id))),
      clear: () => setIds(new Set()),
    };
    return selection;
  }, [rows, ids]);
}
