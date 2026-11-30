import { type ReactNode, useState } from 'react';
import { RecordCardBar } from './RecordCardBar';
import { RecordCards } from './RecordCards';
import type { RecordColumn, RecordSort } from './types';

interface RecordCardListProps<T> {
  columns: RecordColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  sort: RecordSort | null;
  onSort: (sort: RecordSort) => void;
  selectedId?: string | null;
  isLoading?: boolean;
  onSelect?: (row: T) => void;
  /** Marks the end of the list for infinite paging. */
  sentinelRef?: (element: HTMLDivElement | null) => void;
  /** Controls at the end of the sort bar, such as the column chooser. */
  actions?: ReactNode;
}

/** A phone's list: the sort and Select bar over the cards, and the paging sentinel. */
export function RecordCardList<T>({
  columns,
  rows,
  rowKey,
  sort,
  onSort,
  selectedId,
  isLoading,
  onSelect,
  sentinelRef,
  actions,
}: RecordCardListProps<T>) {
  const [selecting, setSelecting] = useState(false);
  return (
    <>
      <RecordCardBar
        columns={columns}
        sort={sort}
        onSort={onSort}
        canSelect={columns.some((column) => column.key === 'select')}
        selecting={selecting}
        onSelecting={setSelecting}
        actions={actions}
      />
      <RecordCards
        columns={columns}
        rows={rows}
        rowKey={rowKey}
        selectedId={selectedId}
        isLoading={isLoading}
        onSelect={onSelect}
        selecting={selecting}
      />
      {sentinelRef && <div ref={sentinelRef} aria-hidden="true" className="h-px" />}
    </>
  );
}
