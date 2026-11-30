import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordEditing } from '@/components/maintenance/MaintenanceRecordHome';
import {
  type RecordHost,
  RecordHostContext,
  RecordPanel,
  type RecordSort,
  RecordTable,
} from '@/components/records';
import {
  PANEL_BESIDE_TABLE,
  useRecordPanelLabels,
  useRecordTableLabels,
} from '@/components/records/detail';
import type { MaintenanceRecordView } from '@/lib/api';
import { useMaintenanceRecordDescriptor } from '../record/useMaintenanceRecordDescriptor';
import { buildJournalColumns, JOURNAL_TABLE_ID } from './journalColumns';

/** Which row the panel is open on, and on which tab — the host decides where it lives. */
export interface JournalPanelState {
  selectedId: string | null;
  tab: string;
  onSelect: (id: string | null) => void;
  onTab: (tab: string) => void;
}

interface JournalTableProps {
  rows: MaintenanceRecordView[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  sort: RecordSort;
  onSortChange: (sort: RecordSort) => void;
  /** Bulk selection, offered to those who may edit. */
  selection: Parameters<typeof buildJournalColumns>[1];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  panel: JournalPanelState;
  editing: RecordEditing;
  /** The toolbar above the table; it takes the column chooser to put in its row. */
  toolbar: (columnChooser: ReactNode) => ReactNode;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction: ReactNode;
  /** Beside the count under the table. */
  footerExtra: ReactNode;
}

/**
 * The journal as a record table, with the row opening in the record panel
 * beside it — Home to read and correct it, History, Notes. The server pages
 * by cursor; the table asks for the next page as the end comes into view.
 */
export function JournalTable({
  rows,
  hasMore,
  loadingMore,
  onLoadMore,
  sort,
  onSortChange,
  selection,
  isLoading,
  error,
  onRetry,
  panel,
  editing,
  toolbar,
  emptyTitle,
  emptyDescription,
  emptyAction,
  footerExtra,
}: JournalTableProps) {
  const { t } = useTranslation();
  const tableLabels = useRecordTableLabels();
  const panelLabels = useRecordPanelLabels();
  const { descriptor, isLoading: isPanelLoading } = useMaintenanceRecordDescriptor(
    panel.selectedId,
    rows,
    editing
  );
  const recordHost: RecordHost = {
    open: (type, id) => {
      if (type !== 'maintenance') return false;
      panel.onSelect(id);
      return true;
    },
  };

  return (
    <RecordHostContext.Provider value={recordHost}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <RecordTable
            tableId={JOURNAL_TABLE_ID}
            columns={buildJournalColumns(t, selection)}
            rows={isLoading ? [] : rows}
            rowKey={(row) => row.id}
            sort={sort}
            onSortChange={onSortChange}
            selectedId={panel.selectedId}
            onSelect={(row) => panel.onSelect(panel.selectedId === row.id ? null : row.id)}
            filterBar={toolbar}
            emptyTitle={emptyTitle}
            emptyDescription={emptyDescription}
            emptyAction={emptyAction}
            footerExtra={footerExtra}
            error={error}
            errorTitle={t('maintenance.loadFailed')}
            onRetry={onRetry}
            isLoading={isLoading}
            countText={rows.length > 0 ? t('maintenance.shown', { count: rows.length }) : ''}
            paging={{ mode: 'infinite', hasMore, onReachEnd: onLoadMore, loadingMore }}
            {...tableLabels}
          />
        </div>
        {descriptor && (
          <RecordPanel
            descriptor={descriptor}
            tab={panel.tab}
            onTabChange={panel.onTab}
            onClose={() => panel.onSelect(null)}
            isLoading={isPanelLoading}
            className={PANEL_BESIDE_TABLE}
            {...panelLabels}
          />
        )}
      </div>
    </RecordHostContext.Provider>
  );
}
