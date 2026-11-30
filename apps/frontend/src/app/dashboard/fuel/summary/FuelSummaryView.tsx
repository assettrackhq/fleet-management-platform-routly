import { RefreshCw } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/app/dashboard/components';
import { ExportControl } from '@/components/ExportControl';
import { BoardControls, PageBoard, usePageBoard } from '@/components/page-board';
import { Button, Card, PageBody, PageHeader, PageShell } from '@/components/ui';
import { useFuelEvents, useFuelOverview } from '@/hooks';
import { downloadFuelOverview } from '@/lib/api';
import { loadFailed } from '@/lib/loadFailed';
import { useUrlFilters } from '@/lib/urlState';
import { FuelFilters, type FuelFiltersValue } from '../components/FuelFilters';
import { useFuelBlocks } from '../useFuelBlocks';
import { getDefaultRange, toIsoRange } from '../utils';

interface FuelSummaryViewProps {
  /** The events/summary switch, beside the filters. */
  views: ReactNode;
}

/** The section's KPIs, charts and breakdown: the view beside its events table. */
export function FuelSummaryView({ views }: FuelSummaryViewProps) {
  const { t } = useTranslation();
  // Computed once, so the default is stable for as long as the page is open —
  // `useUrlFilters` prunes against it, and a default that moved between renders
  // would re-navigate on every pass.
  const defaults = useMemo<FuelFiltersValue>(
    () => ({ ...getDefaultRange(), groupBy: 'vehicle' }),
    []
  );
  const [filters, setFilters] = useUrlFilters(defaults);

  const range = toIsoRange(filters.from, filters.to);

  const scope = {
    from: range.from,
    to: range.to,
    vehicleId: filters.vehicleId,
    groupId: filters.groupId,
    driverId: filters.driverId,
  };
  const overview = useFuelOverview({ ...scope, groupBy: filters.groupBy });
  const { data, isLoading } = overview;
  // The charts read the same window two more ways. When the table is already
  // grouped by day or by vehicle, React Query hands back the same request.
  const daily = useFuelOverview({ ...scope, groupBy: 'date' });
  const byVehicle = useFuelOverview({ ...scope, groupBy: 'vehicle' });
  const recent = useFuelEvents({ ...scope, limit: 6 });
  const queries = [overview, daily, byVehicle, recent];
  // One failed request takes the whole board: a block of zeros beside blocks
  // of real figures reads as "this fleet burned nothing".
  // note: all-or-nothing; a per-block error needs a state that fits a 2-row block.
  const hasFailed = queries.some(loadFailed);
  const isFetching = queries.some((query) => query.isFetching);

  const blocks = useFuelBlocks({
    overview: data,
    isLoading,
    groupBy: filters.groupBy,
    daily: daily.data?.rows ?? [],
    byVehicle: byVehicle.data?.rows ?? [],
    events: recent.data?.data ?? [],
  });
  const board = usePageBoard('fuel', blocks);

  const refresh = () => {
    for (const query of queries) query.refetch();
  };

  const handleExport = async (format: 'csv' | 'xlsx' | 'pdf') =>
    downloadFuelOverview({
      from: range.from,
      to: range.to,
      groupBy: filters.groupBy,
      vehicleId: filters.vehicleId,
      groupId: filters.groupId,
      driverId: filters.driverId,
      format,
    });

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={t('fuel.title')}
          description={
            hasFailed ? undefined : t('common.totalCount', { count: data?.rows?.length ?? 0 })
          }
          actions={
            board.isEditing ? (
              <BoardControls board={board} />
            ) : (
              <>
                <BoardControls board={board} />
                <ExportControl
                  formats={['csv', 'xlsx', 'pdf']}
                  onExport={handleExport}
                  exportLabel={t('common.export')}
                  successMessage={t('fuel.exported')}
                  errorMessage={t('fuel.exportFailed')}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={refresh}
                  aria-label={t('fuel.refresh')}
                >
                  <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
                </Button>
              </>
            )
          }
        />

        {views}

        <FuelFilters value={filters} onChange={setFilters} />

        {hasFailed ? (
          <Card className="gap-0">
            <ListError onRetry={refresh} />
          </Card>
        ) : (
          <PageBoard blocks={blocks} board={board} />
        )}
      </PageBody>
    </PageShell>
  );
}
