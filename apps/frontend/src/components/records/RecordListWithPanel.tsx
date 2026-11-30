import { PANEL_BESIDE_TABLE, useRecordPanelLabels, useRecordTableLabels } from './detail';
import { RecordPanel } from './RecordPanel';
import { RecordTable } from './RecordTable';
import type { RecordDescriptor, RecordTableProps } from './types';
import type { RecordSelection } from './useRecordSelection';

type TableProps<T> = Pick<
  RecordTableProps<T>,
  | 'tableId'
  | 'columns'
  | 'rows'
  | 'emptyTitle'
  | 'error'
  | 'errorTitle'
  | 'onRetry'
  | 'isLoading'
  | 'countText'
>;

interface RecordListWithPanelProps<T> extends TableProps<T> {
  selection: RecordSelection;
  /** Null while nothing is open. */
  descriptor: RecordDescriptor | null;
}

/** An unsorted, single-page list of records with the open one beside it. */
export function RecordListWithPanel<T extends { id: string }>({
  selection,
  descriptor,
  ...table
}: RecordListWithPanelProps<T>) {
  const { selectedId, select, tab, setTab } = selection;
  const tableLabels = useRecordTableLabels();
  const panelLabels = useRecordPanelLabels();
  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        <RecordTable
          {...table}
          rowKey={(row) => row.id}
          sort={null}
          onSortChange={() => undefined}
          selectedId={selectedId}
          onSelect={(row) => select(row.id === selectedId ? null : row.id)}
          paging={{ mode: 'pages', page: 1, totalPages: 1, onPageChange: () => undefined }}
          {...tableLabels}
        />
      </div>
      {descriptor && (
        <RecordPanel
          descriptor={descriptor}
          tab={tab}
          onTabChange={setTab}
          onClose={() => select(null)}
          className={PANEL_BESIDE_TABLE}
          {...panelLabels}
        />
      )}
    </div>
  );
}
