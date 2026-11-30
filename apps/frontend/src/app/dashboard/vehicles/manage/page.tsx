import { Link } from '@tanstack/react-router';
import { FolderTree, Plus, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RecordPanel, type RecordSort, RecordTable } from '@/components/records';
import {
  PANEL_BESIDE_TABLE,
  useRecordPanelLabels,
  useRecordTableLabels,
} from '@/components/records/detail';
import { Button, PageBody, PageHeader, PageShell } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { useUrlFilters } from '@/lib/urlState';
import { NewUnitPanel } from './panel/NewUnitPanel';
import { useUnitPanel } from './panel/useUnitPanel';
import { BulkActions } from './table/BulkActions';
import { buildUnitColumns, UNITS_TABLE_ID } from './table/columns';
import { UnitFiltersBar } from './table/UnitFiltersBar';
import { type UnitFilters, useUnitRows } from './table/useUnitRows';
import { useUnitSelection } from './table/useUnitSelection';

const DEFAULTS = { search: '', group: 'all', active: 'all', record: '', tab: 'home' } as const;
type PageState = UnitFilters & { record: string; tab: string };

/**
 * Vehicles: every unit in one table, no pages, and its properties in the
 * panel beside it. A row opens the panel; its name links the full page.
 */
export default function VehicleManagePage() {
  const { t } = useTranslation();
  const now = useNow();
  const tableLabels = useRecordTableLabels();
  const panelLabels = useRecordPanelLabels();
  const [state, setState] = useUrlFilters<PageState>(DEFAULTS as PageState);
  const [sort, setSort] = useState<RecordSort>({ field: 'name', direction: 'asc' });
  const [creating, setCreating] = useState(false);
  const units = useUnitRows(state, sort);
  const selection = useUnitSelection(units.rows);
  const columns = useMemo(() => buildUnitColumns(t, selection, new Date(now)), [t, selection, now]);
  const record = state.record || null;
  const { descriptor, isLoading } = useUnitPanel(record, units.all);

  const open = (id: string | null) => {
    setCreating(false);
    setState({ record: id ?? '', tab: id ? state.tab : 'home' });
  };

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={t('vehicles.title')}
          description={t('common.totalCount', { count: units.total })}
          actions={
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void units.refetch()}
                aria-label={t('vehicles.refresh')}
              >
                <RefreshCw className={`size-4 ${units.isFetching ? 'animate-spin' : ''}`} />
              </Button>
              <Button variant="outline" asChild>
                <Link to="/dashboard/vehicles/groups">
                  <FolderTree className="size-4" />
                  {t('common.groups')}
                </Link>
              </Button>
              <Button
                onClick={() => {
                  open(null);
                  setCreating(true);
                }}
              >
                <Plus className="size-4" />
                {t('unitProps.newUnit')}
              </Button>
            </>
          }
        />

        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            {selection.selected.length > 0 && (
              <BulkActions selected={selection.selected} onClear={selection.clear} />
            )}
            <RecordTable
              tableId={UNITS_TABLE_ID}
              columns={columns}
              rows={units.visible}
              rowKey={(row) => row.id}
              sort={sort}
              onSortChange={setSort}
              selectedId={record}
              onSelect={(row) => open(record === row.id ? null : row.id)}
              filterBar={(chooser) => (
                <UnitFiltersBar filters={state} onChange={setState} trailing={chooser} />
              )}
              emptyTitle={t('unitProps.empty')}
              emptyDescription={t('unitProps.emptyHint')}
              error={units.error}
              errorTitle={t('unitProps.loadFailed')}
              onRetry={() => void units.refetch()}
              isLoading={units.isLoading}
              countText={t(units.truncated ? 'unitProps.countTruncated' : 'unitProps.count', {
                shown: units.rows.length,
                total: units.total,
              })}
              paging={{ mode: 'infinite', hasMore: units.hasMore, onReachEnd: units.showMore }}
              {...tableLabels}
            />
          </div>
          {creating && (
            <NewUnitPanel
              onClose={() => setCreating(false)}
              onCreated={(id) => open(id)}
              className={PANEL_BESIDE_TABLE}
            />
          )}
          {!creating && descriptor && (
            <RecordPanel
              descriptor={descriptor}
              tab={state.tab}
              onTabChange={(tab) => setState({ tab })}
              onClose={() => open(null)}
              isLoading={isLoading}
              className={PANEL_BESIDE_TABLE}
              {...panelLabels}
            />
          )}
        </div>
      </PageBody>
    </PageShell>
  );
}
