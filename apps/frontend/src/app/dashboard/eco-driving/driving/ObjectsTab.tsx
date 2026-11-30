import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/app/dashboard/components/DashboardStates';
import { useDriverDescriptor } from '@/app/dashboard/driverRecord';
import { useUnitDescriptor } from '@/app/dashboard/unitRecord';
import { PageBoard, type PageBoardState } from '@/components/page-board';
import { RecordPanel } from '@/components/records';
import { PANEL_BESIDE_TABLE, useRecordPanelLabels } from '@/components/records/detail';
import { withStableColors } from '@/components/scoring/scoreMath';
import { ChartSkeleton } from '@/components/ui';
import { useDrivingCriteria, useDrivingDaily, useDrivingSummary, useScoringProfile } from '@/hooks';
import type { DrivingSummaryRow } from '@/lib/api';
import { useBoardBlocks } from './boardLayouts';
import { ObjectsFigures } from './ObjectsFigures';
import { ObjectsTable } from './ObjectsTable';
import { CollectingState, SinceNotice } from './SinceState';
import { sinceStatus } from './sinceStatus';
import { TableSkeleton } from './TableCard';

const CriteriaDonut = lazy(() =>
  import('@/components/scoring/CriteriaDonut').then((mod) => ({ default: mod.CriteriaDonut }))
);
const DailyLossChart = lazy(() =>
  import('./DailyLossChart').then((mod) => ({ default: mod.DailyLossChart }))
);

interface ObjectsTabParams {
  from: string;
  to: string;
  vehicleIds: string[];
  driverIds: string[];
  /** Criteria the server scores with; empty means all of them. */
  criteria: string[];
}

/** The driver or vehicle open in the record panel, and the panel's tab. */
interface ObjectsTabPanel {
  selectedId: string | null;
  tab: string;
  onSelect: (id: string | null) => void;
  onTab: (tab: string) => void;
}

interface ObjectsTabProps {
  by: 'drivers' | 'vehicles';
  params: ObjectsTabParams;
  board: PageBoardState;
  /** Where the page keeps the open record; without it the tab keeps its own. */
  panel?: ObjectsTabPanel;
}

/**
 * One shared tab for drivers and vehicles, as blocks on the page's
 * board: figures, criteria donut, daily lost-points bars, and the worst-first
 * ranking. A row opens its driver or vehicle in the record panel beside the
 * table. A criteria filter refetches — the server rescores, the old numbers
 * dim meanwhile. Error, loading and pre-`since` states stay distinct: a failed
 * load never reads as "no violations".
 */
export function ObjectsTab({ by, params, board, panel: hosted }: ObjectsTabProps) {
  const { t } = useTranslation();
  const panelLabels = useRecordPanelLabels();
  const [own, setOwn] = useState({ id: null as string | null, tab: 'home' });
  const panel: ObjectsTabPanel = hosted ?? {
    selectedId: own.id,
    tab: own.tab,
    onSelect: (id) => setOwn((prev) => ({ id, tab: id ? prev.tab : 'home' })),
    onTab: (tab) => setOwn((prev) => ({ ...prev, tab })),
  };
  const meta = useDrivingCriteria(params);

  const query = useMemo(
    () => ({
      from: params.from,
      to: params.to,
      vehicleIds: params.vehicleIds.length ? params.vehicleIds : undefined,
      driverIds: params.driverIds.length ? params.driverIds : undefined,
      criteria: params.criteria.length ? params.criteria : undefined,
    }),
    [params]
  );

  const summary = useDrivingSummary(
    { ...query, by: by === 'drivers' ? 'driver' : 'vehicle' },
    { keepPrevious: true }
  );
  const daily = useDrivingDaily(query, { keepPrevious: true });
  const profile = useScoringProfile();

  // The ranking rows carry no live snapshot, so both descriptors fall back to
  // the record's own endpoint. Called unconditionally; only the open tab's
  // hook has an id to fetch.
  const driver = useDriverDescriptor(by === 'drivers' ? panel.selectedId : null, []);
  const vehicle = useUnitDescriptor(by === 'vehicles' ? panel.selectedId : null, [], '');
  const { descriptor, isLoading: isPanelLoading } = by === 'drivers' ? driver : vehicle;

  // The page owns the URL: a second click on the open row closes its panel.
  const onRowClick = (row: DrivingSummaryRow) => {
    if (!row.id) return;
    panel.onSelect(panel.selectedId === row.id ? null : row.id);
  };

  const criteriaInfo = useMemo(
    () => withStableColors(summary.data?.criteria ?? [], meta.data),
    [summary.data, meta.data]
  );
  const known = meta.data ?? criteriaInfo;
  const nameBySlug = useMemo(() => new Map(known.map((c) => [c.slug, c.name])), [known]);
  const colorBySlug = useMemo(() => new Map(known.map((c) => [c.slug, c.colorIndex])), [known]);

  const since = profile.data?.effective?.drivingScore?.since ?? null;
  const status = sinceStatus(params.from, params.to, since);
  const isFetching = summary.isFetching || daily.isFetching;
  const chartFallback = <ChartSkeleton label={t('common.loadingChart')} />;
  const selected = by === 'vehicles' ? params.vehicleIds.length : params.driverIds.length;

  const blocks = useBoardBlocks(by, {
    figures: <ObjectsFigures summary={summary.data} isFetching={isFetching && !!summary.data} />,
    criteria: summary.data ? (
      <Suspense fallback={chartFallback}>
        <CriteriaDonut criteria={criteriaInfo} />
      </Suspense>
    ) : (
      chartFallback
    ),
    daily: daily.data ? (
      <Suspense fallback={chartFallback}>
        <DailyLossChart days={daily.data.days} criteria={criteriaInfo} />
      </Suspense>
    ) : (
      chartFallback
    ),
    table: summary.data ? (
      <ObjectsTable
        by={by}
        rows={summary.data.rows}
        nameBySlug={nameBySlug}
        colorBySlug={colorBySlug}
        selectedId={panel.selectedId}
        onRowClick={onRowClick}
        isFetching={isFetching}
      />
    ) : (
      <TableSkeleton rows={selected > 0 ? Math.min(selected, 8) : 8} />
    ),
  });

  if (status === 'all' && since) return <CollectingState since={since} />;

  const error = summary.error ?? daily.error;
  if (error) {
    return (
      <ErrorState
        message={t('driving.loadFailed')}
        onRetry={() => {
          summary.refetch();
          daily.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      {status === 'partial' && since ? <SinceNotice since={since} /> : null}
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <PageBoard blocks={blocks} board={board} />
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
    </div>
  );
}
