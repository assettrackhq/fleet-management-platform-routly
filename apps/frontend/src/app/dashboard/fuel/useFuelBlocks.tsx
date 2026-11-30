import { lazy, Suspense, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardBlock } from '@/components/page-board';
import { ChartSkeleton } from '@/components/ui';
import type { FuelEventRow, FuelOverviewResponse, FuelOverviewRow } from '@/lib/api';
import type { FuelFiltersValue } from './components/FuelFilters';
import { FuelKpiCards } from './components/FuelKpiCards';
import { FuelOverviewTable } from './components/FuelOverviewTable';
import { FuelRecentEvents } from './components/FuelRecentEvents';
import { FuelTopConsumers } from './components/FuelTopConsumers';

// The charts are the heavy part of this screen, so they load after the figures.
const FuelDailyChart = lazy(() =>
  import('./components/FuelDailyChart').then((mod) => ({ default: mod.FuelDailyChart }))
);
const FuelFillsChart = lazy(() =>
  import('./components/FuelFillsChart').then((mod) => ({ default: mod.FuelFillsChart }))
);

interface FuelBlocksInput {
  overview?: FuelOverviewResponse;
  isLoading: boolean;
  groupBy: FuelFiltersValue['groupBy'];
  daily: FuelOverviewRow[];
  byVehicle: FuelOverviewRow[];
  events: FuelEventRow[];
}

/**
 * The fuel overview as blocks a person can arrange. The ids are what a saved
 * layout is written under, so they stay as they are once shipped.
 */
export function useFuelBlocks({
  overview,
  isLoading,
  groupBy,
  daily,
  byVehicle,
  events,
}: FuelBlocksInput): BoardBlock[] {
  const { t } = useTranslation();

  return useMemo(() => {
    const chart = (node: React.ReactNode) => (
      <Suspense fallback={<ChartSkeleton label={t('common.loadingChart')} />}>{node}</Suspense>
    );
    return [
      {
        id: 'figures',
        title: t('fuel.figures'),
        content: (
          <FuelKpiCards
            totals={overview?.totals ?? null}
            currency={overview?.currency}
            isLoading={isLoading}
          />
        ),
        at: [0, 0, 12, 2],
        minW: 6,
        minH: 2,
      },
      {
        id: 'daily',
        title: t('fuel.dailyTitle'),
        content: chart(<FuelDailyChart rows={daily} />),
        at: [0, 2, 6, 9],
        minW: 4,
        minH: 6,
      },
      {
        id: 'fills',
        title: t('fuel.fillsTitle'),
        content: chart(<FuelFillsChart rows={daily} />),
        at: [6, 2, 6, 9],
        minW: 4,
        minH: 6,
      },
      {
        id: 'topConsumers',
        title: t('fuel.topConsumers'),
        content: <FuelTopConsumers rows={byVehicle} />,
        at: [0, 11, 6, 11],
        minW: 3,
        minH: 5,
      },
      {
        id: 'recentEvents',
        title: t('fuel.recentEvents'),
        content: <FuelRecentEvents events={events} />,
        at: [6, 11, 6, 11],
        minW: 3,
        minH: 5,
      },
      {
        id: 'breakdown',
        title: t('fuel.breakdown'),
        content: <FuelOverviewTable rows={overview?.rows ?? []} groupBy={groupBy} />,
        at: [0, 22, 12, 14],
        minW: 6,
        minH: 6,
      },
    ];
  }, [t, overview, isLoading, groupBy, daily, byVehicle, events]);
}
