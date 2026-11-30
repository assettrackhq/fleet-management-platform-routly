import { Button, Card, EmptyState, ErrorState, Table } from '@routly/ui';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import { ColumnChooser } from './ColumnChooser';
import { RecordCardList } from './RecordCardList';
import { RecordHead } from './RecordHead';
import { RecordRows } from './RecordRows';
import { RecordTableFooter } from './RecordTableFooter';
import type { RecordTableProps } from './types';
import { useReachEnd } from './useReachEnd';
import { useRecordColumns } from './useRecordColumns';
import { useRecordRowActions } from './useRecordRowActions';

/**
 * One table for every record screen: trips, fuel, maintenance, eco-driving,
 * events and the fleet units list all draw through here.
 *
 * About 24 tables were built by hand on the ui primitives, each with its own
 * idea of sorting, filtering, paging and column choice. The columns stay with
 * the callers — units and trips are different rows — but the behaviour is one
 * implementation: server ordering, URL-driven state where it is shareable,
 * per-table visibility in preferences, `?record=` selection with keyboard
 * travel, and the same loading/empty/error states.
 *
 * Below `md` the table is a list of cards (see `RecordCards`), each with its
 * title, a status chip and a few labelled fields, because most of every wide
 * row sat off-screen. Sorting moves to a control above the cards and bulk
 * selection to a Select mode. From `md` up it scrolls sideways, first column pinned.
 */
export function RecordTable<T>({
  tableId,
  columns,
  groups = [],
  rows,
  rowKey,
  sort,
  onSortChange,
  selectedId,
  onSelect,
  filterBar,
  emptyTitle,
  emptyDescription,
  emptyAction,
  error,
  errorTitle,
  retryLabel,
  onRetry,
  isLoading,
  footerExtra,
  countText,
  paging,
  fill = false,
  previousLabel,
  nextLabel,
  showColumnsLabel,
  showAllLabel,
  moveUpLabel,
}: RecordTableProps<T>) {
  const { visibleColumns, visibleKeys, toggleColumn, moveColumnUp, reset } = useRecordColumns(
    tableId,
    columns
  );
  const narrow = useIsNarrow();
  const setSentinel = useReachEnd(paging, narrow);

  const { openRow, handleKeyDown, handleSort } = useRecordRowActions({
    columns,
    rows,
    rowKey,
    sort,
    onSortChange,
    selectedId,
    onSelect,
  });

  const chooser = (
    <ColumnChooser
      tableId={tableId}
      columns={columns}
      groups={groups}
      visibleKeys={visibleKeys}
      onToggle={toggleColumn}
      onMoveUp={moveColumnUp}
      onReset={reset}
      showColumnsLabel={showColumnsLabel}
      showAllLabel={showAllLabel}
      moveUpLabel={moveUpLabel}
    />
  );

  const slotted = typeof filterBar === 'function';

  return (
    <div className={cn(fill && 'flex h-full min-h-0 flex-col')}>
      {/* A caller may take the chooser as a slot to put it beside its filters;
          plain filters leave it on a row of its own, or on a phone in the sort
          bar over the cards rather than alone on a line above them. */}
      {typeof filterBar === 'function' ? (
        filterBar(chooser)
      ) : (
        <>
          {filterBar}
          {!narrow && <div className="mb-3 flex items-center justify-end">{chooser}</div>}
        </>
      )}

      {/* The table's own box scrolls both ways, bounded to the screen, so the
          column names stay pinned; with `fill` the rows scroll in the cell. */}
      <Card className={cn('gap-0 overflow-hidden py-0', fill && 'min-h-0')}>
        {narrow ? (
          <RecordCardList
            columns={visibleColumns}
            rows={rows}
            rowKey={rowKey}
            sort={sort}
            onSort={onSortChange}
            selectedId={selectedId}
            isLoading={isLoading}
            onSelect={onSelect}
            sentinelRef={paging.mode === 'infinite' ? setSentinel : undefined}
            actions={slotted ? undefined : chooser}
          />
        ) : (
          <Table
            stacked={false}
            stickyHeader
            containerClassName={cn('edge-fade-end max-h-[calc(100dvh-14rem)]', fill && 'min-h-0')}
            role="grid"
            aria-rowcount={rows.length}
            tabIndex={onSelect ? 0 : undefined}
            onKeyDown={handleKeyDown}
            className="outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <RecordHead columns={visibleColumns} sort={sort} onSort={handleSort} />
            <RecordRows
              columns={visibleColumns}
              rows={rows}
              rowKey={rowKey}
              selectedId={selectedId}
              isLoading={isLoading}
              onSelect={onSelect}
              onOpen={(row) => openRow(row, true)}
            />
            {paging.mode === 'infinite' && (
              <tbody aria-hidden="true">
                <tr ref={setSentinel} className="border-0">
                  <td colSpan={Math.max(visibleColumns.length, 1)} className="h-px p-0" />
                </tr>
              </tbody>
            )}
          </Table>
        )}
      </Card>

      {error && (
        <ErrorState
          title={errorTitle}
          message={error}
          action={<Button onClick={onRetry}>{retryLabel}</Button>}
          className="mt-4"
        />
      )}
      {!error && !isLoading && rows.length === 0 && (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
          className="mt-4"
        />
      )}

      <RecordTableFooter
        countText={countText}
        footerExtra={footerExtra}
        paging={paging}
        previousLabel={previousLabel}
        nextLabel={nextLabel}
      />
    </div>
  );
}
