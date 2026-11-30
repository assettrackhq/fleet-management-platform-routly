import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterBar } from '@/components/FilterBar';
import { RecordFields, RecordPanel, RecordTable, useRecordColumns } from '@/components/records';
import {
  capturedSensorGroup,
  PANEL_BESIDE_TABLE,
  requestedSensorStats,
  sensorStatGroup,
  useRecordPanelLabels,
  useRecordTableLabels,
} from '@/components/records/detail';
import { useEventsJournal } from '@/hooks';
import type { JournalQuery } from '@/lib/api';
import { cn } from '@/lib/utils';
import { AlertReadButton } from './AlertReadButton';
import { describeJournalRow } from './describeJournalRow';
import { type JournalFilterKey, JournalFilters } from './JournalFilters';
import { buildJournalColumns, JOURNAL_TABLE_ID } from './journalColumns';
import { journalRowKey } from './journalFormat';
import { countFilters, type JournalViewState, NO_FILTERS, toJournalQuery } from './journalState';
import { useJournalTypes } from './useJournalTypes';

interface JournalTableProps {
  /** What the screen fixes: a vehicle and its period, a geofence and its visits. */
  scope?: JournalQuery;
  state: JournalViewState;
  onStateChange: (next: JournalViewState) => void;
  /** Filters the scope already decides, and so are not offered. */
  hiddenFilters?: readonly JournalFilterKey[];
}

/**
 * The fleet events journal as a record table: one implementation behind the
 * Events section, a vehicle's events tab and a geofence's visits, each of
 * which only fixes part of the query. Order is the server's, newest first, and the list grows as it is scrolled; a
 * row opens in the panel beside the table, and its start links the full page.
 */
export function JournalTable({
  scope = {},
  state,
  onStateChange,
  hiddenFilters,
}: JournalTableProps) {
  const { t } = useTranslation();
  const tableLabels = useRecordTableLabels();
  const panelLabels = useRecordPanelLabels();
  const types = useJournalTypes();
  const columns = useMemo(() => buildJournalColumns(t, types), [t, types]);
  // The journal's own columns first, unbanded; the sensor columns below them.
  const groups = useMemo(
    () => [{ id: '', label: '' }, sensorStatGroup(t), capturedSensorGroup(t)],
    [t]
  );
  const { visibleKeys } = useRecordColumns(JOURNAL_TABLE_ID, columns);
  const sensorStats = requestedSensorStats(visibleKeys);
  const query = {
    ...toJournalQuery(scope, state),
    ...(sensorStats.length > 0 && { sensorStats }),
  };
  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useEventsJournal(query);

  const rows = data ?? [];
  const selected = rows.find((row) => journalRowKey(row) === state.record) ?? null;
  const described = selected ? describeJournalRow(t, selected, types.label(selected.type)) : null;
  // A new alert is read from its panel's Home, above its fields.
  const descriptor =
    described && selected?.source === 'alert' && selected.status === 'NEW'
      ? {
          ...described,
          home: () => (
            <>
              <div className="px-5 pt-3">
                <AlertReadButton alertId={selected.id} />
              </div>
              <RecordFields sections={described.sections} />
            </>
          ),
        }
      : described;

  const update = (patch: Partial<JournalViewState>) => onStateChange({ ...state, ...patch });

  return (
    <div className="flex items-start gap-4">
      <div
        className={cn(
          'min-w-0 flex-1 transition-opacity',
          isFetching && !isLoading && 'opacity-60'
        )}
      >
        <RecordTable
          tableId={JOURNAL_TABLE_ID}
          columns={columns}
          groups={groups}
          rows={rows}
          rowKey={journalRowKey}
          sort={null}
          onSortChange={() => undefined}
          selectedId={state.record}
          onSelect={(row) => {
            const key = journalRowKey(row);
            update({ record: state.record === key ? null : key });
          }}
          filterBar={(chooser) => (
            <FilterBar
              activeCount={countFilters(state.filters)}
              onReset={() => update({ filters: NO_FILTERS })}
              actions={chooser}
              filters={
                <JournalFilters
                  filters={state.filters}
                  onChange={(filters) => update({ filters })}
                  hidden={hiddenFilters}
                />
              }
            />
          )}
          emptyTitle={t('journal.empty')}
          emptyDescription={t('journal.emptyHint')}
          error={error && rows.length === 0 ? error.message : null}
          errorTitle={t('journal.loadFailed')}
          onRetry={() => void refetch()}
          isLoading={isLoading}
          countText={t('journal.loaded', { count: rows.length })}
          paging={{
            mode: 'infinite',
            hasMore: hasNextPage,
            onReachEnd: () => void fetchNextPage(),
            loadingMore: isFetchingNextPage,
          }}
          {...tableLabels}
        />
      </div>
      {descriptor && (
        <RecordPanel
          descriptor={descriptor}
          tab={state.tab}
          onTabChange={(tab) => update({ tab })}
          onClose={() => update({ record: null, tab: 'home' })}
          {...panelLabels}
          className={PANEL_BESIDE_TABLE}
        />
      )}
    </div>
  );
}
