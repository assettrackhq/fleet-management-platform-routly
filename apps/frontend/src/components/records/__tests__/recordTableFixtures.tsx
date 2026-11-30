import { vi } from 'vitest';
import type { RecordColumn } from '../types';

export interface Row {
  id: string;
  name: string;
}

const columns: RecordColumn<Row>[] = [
  {
    key: 'name',
    header: 'Name',
    sortable: true,
    render: (row) => <span>{row.name}</span>,
    href: (row) => `/items/${row.id}`,
  },
  {
    key: 'note',
    header: 'Note',
    render: () => <span>note</span>,
  },
];

export const rows: Row[] = [
  { id: 'b', name: 'Bravo' },
  { id: 'a', name: 'Alpha' },
];

export const base = {
  tableId: 'test',
  columns,
  rows,
  rowKey: (row: Row) => row.id,
  sort: null,
  onSortChange: vi.fn(),
  emptyTitle: 'Nothing here',
  errorTitle: 'Failed',
  retryLabel: 'Retry',
  countText: '2 of 2',
  paging: { mode: 'pages', page: 1, totalPages: 1, onPageChange: vi.fn() },
  previousLabel: 'Back',
  nextLabel: 'Next',
  showColumnsLabel: 'Columns',
  showAllLabel: 'Show all',
  moveUpLabel: (column: string) => `Move ${column} up`,
} as const;
