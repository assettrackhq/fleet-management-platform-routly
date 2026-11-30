import { useNavigate } from '@tanstack/react-router';
import type { KeyboardEvent } from 'react';
import type { RecordColumn, RecordTableProps } from './types';

type RowActionProps<T> = Pick<
  RecordTableProps<T>,
  'columns' | 'rows' | 'rowKey' | 'sort' | 'onSortChange' | 'selectedId' | 'onSelect'
>;

/** Opening, keyboard travel and sorting for the rows of a `RecordTable`. */
export function useRecordRowActions<T>({
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  selectedId,
  onSelect,
}: RowActionProps<T>) {
  const navigate = useNavigate();

  const openRow = (row: T, newTab: boolean) => {
    const href = columns.map((column) => column.href?.(row)).find(Boolean);
    if (!href) return;
    if (newTab) {
      window.open(href, '_blank', 'noopener');
      return;
    }
    // The destination is caller data, not a route the generic table can name.
    navigate({ href });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (!onSelect || rows.length === 0) return;
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Enter') return;
    event.preventDefault();
    const index = rows.findIndex((row) => rowKey(row) === selectedId);
    if (event.key === 'Enter') {
      const current = index >= 0 ? rows[index] : undefined;
      if (current) openRow(current, false);
      return;
    }
    const next = event.key === 'ArrowDown' ? index + 1 : index - 1;
    const row = rows[next] ?? (event.key === 'ArrowDown' ? rows[0] : rows[rows.length - 1]);
    if (row) onSelect(row);
  };

  const handleSort = (column: RecordColumn<T>) => {
    if (!column.sortable) return;
    const direction = sort?.field === column.key && sort.direction === 'asc' ? 'desc' : 'asc';
    onSortChange({ field: column.key, direction });
  };

  return { openRow, handleKeyDown, handleSort };
}
