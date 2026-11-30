import { useMemo } from 'react';
import { useTableColumns } from '@/hooks/useTableColumns';
import type { RecordColumn } from './types';

/**
 * Which columns one record table shows, in which order, and the three ways a
 * reader changes that.
 *
 * The saved order is a closed list: an unknown key in it is dropped rather
 * than skipped over, because a saved order can name a column the table no
 * longer builds. An empty save means "all", so a table that gains a column
 * shows it instead of hiding it behind a choice made before it existed.
 */
export function useRecordColumns<T>(tableId: string, columns: RecordColumn<T>[]) {
  const { columns: saved, setColumns } = useTableColumns(tableId);

  const visibleColumns = useMemo(() => {
    const byKey = new Map(columns.map((column) => [column.key, column]));
    if (saved.length === 0) return columns.filter((column) => column.defaultVisible !== false);
    return saved.map((key) => byKey.get(key)).filter((c): c is RecordColumn<T> => Boolean(c));
  }, [columns, saved]);

  const visibleKeys = useMemo(() => visibleColumns.map((c) => c.key), [visibleColumns]);

  const toggleColumn = (key: string) => {
    // The first column identifies the row; hiding it leaves numbers with
    // nothing to attach them to.
    if (key === columns[0]?.key) return;
    const next = visibleKeys.includes(key)
      ? visibleKeys.filter((k) => k !== key)
      : [...visibleKeys, key].sort(
          (a, b) => columns.findIndex((c) => c.key === a) - columns.findIndex((c) => c.key === b)
        );
    setColumns(next);
  };

  const moveColumnUp = (key: string) => {
    const index = visibleKeys.indexOf(key);
    if (index <= 0) return;
    const next = [...visibleKeys];
    // Swapped, not mirrored: assigning each slot its own value back is the
    // version of this line that silently does nothing.
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    setColumns(next);
  };

  return {
    visibleColumns,
    visibleKeys,
    toggleColumn,
    moveColumnUp,
    reset: () => setColumns([]),
  };
}
