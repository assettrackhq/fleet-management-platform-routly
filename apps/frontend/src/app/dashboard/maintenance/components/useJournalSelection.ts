import { useState } from 'react';

const NONE: Set<string> = new Set();

/**
 * A selection belongs to the rows it was made on. Any filter or vehicle
 * change starts an empty one, so a bulk delete can never reach rows that are
 * no longer on screen. Re-sorting is not a filter: the checked rows are
 * still the rows the reader picked.
 */
export function useJournalSelection(pageKey: string, rows: { id: string }[]) {
  const [selection, setSelection] = useState({ key: pageKey, ids: NONE });
  const selected = selection.key === pageKey ? selection.ids : NONE;
  const setSelected = (update: (prev: Set<string>) => Set<string>) =>
    setSelection({ key: pageKey, ids: update(selected) });

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected((prev) =>
      prev.size === rows.length ? new Set() : new Set(rows.map((row) => row.id))
    );
  };

  const clear = () => setSelected(() => NONE);

  return { selected, toggle, toggleAll, clear };
}
