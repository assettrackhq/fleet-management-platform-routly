import { lazy, type ReactNode, Suspense, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { PageBoard, type PageBoardState } from '@/components/page-board';
import { ChartSkeleton } from '@/components/ui';
import { useEcoDrivers, useEcoFleet, useEcoTrips, useEcoVehicles } from '@/hooks';
import { toIsoRange } from '@/lib/dates';
import { EcoFleetSummary, type EcoRankingRow, EcoRankingTable } from '../components';
import { useBoardBlocks } from './boardLayouts';
import { TableSkeleton } from './TableCard';

const ScoreTrendChart = lazy(() =>
  import('../components/ScoreTrendChart').then((mod) => ({ default: mod.ScoreTrendChart }))
);

const ComponentBreakdownChart = lazy(() =>
  import('../components/ComponentBreakdownChart').then((mod) => ({
    default: mod.ComponentBreakdownChart,
  }))
);

interface EfficiencyTabParams {
  from: string;
  to: string;
  vehicleIds: string[];
  driverIds: string[];
}

interface EfficiencyTabProps {
  params: EfficiencyTabParams;
  board: PageBoardState;
}

/**
 * The old eco-driving screen, moved here unchanged in logic: fleet
 * figures, component radar, trip trend, driver/vehicle rankings — as blocks
 * on the page's board, in the same cards as the ranking tabs.
 */
export function EfficiencyTab({ params, board }: EfficiencyTabProps) {
  const { t } = useTranslation();
  const query = useMemo(() => {
    const range = toIsoRange(params.from, params.to);
    return {
      from: range.from,
      to: range.to,
      vehicleIds: params.vehicleIds.length ? params.vehicleIds : undefined,
      driverIds: params.driverIds.length ? params.driverIds : undefined,
    };
  }, [params]);

  const fleet = useEcoFleet(query);
  const drivers = useEcoDrivers(query);
  const vehicles = useEcoVehicles(query);
  const trips = useEcoTrips(query);

  const driverRows: EcoRankingRow[] = useMemo(
    () =>
      (drivers.data?.drivers ?? []).map((d) => ({
        ...d,
        id: d.driverId ?? 'unassigned',
        label: d.driverName ?? t('common.unassigned'),
      })),
    [drivers.data, t]
  );
  const vehicleRows: EcoRankingRow[] = useMemo(
    () =>
      (vehicles.data?.vehicles ?? []).map((v) => ({
        ...v,
        id: v.vehicleId,
        label: v.vehicleName ?? v.plateNumber ?? v.vehicleId,
      })),
    [vehicles.data]
  );

  const chartFallback = <ChartSkeleton label={t('common.loadingChart')} />;
  const chart = (isLoading: boolean, node: ReactNode) =>
    isLoading ? chartFallback : <Suspense fallback={chartFallback}>{node}</Suspense>;

  const blocks = useBoardBlocks('efficiency', {
    figures: <EcoFleetSummary fleet={fleet.data?.fleet} isLoading={fleet.isLoading} />,
    breakdown: chart(
      fleet.isLoading,
      <ComponentBreakdownChart components={fleet.data?.fleet?.components} />
    ),
    trend: chart(trips.isLoading, <ScoreTrendChart trips={trips.data?.trips ?? []} />),
    drivers: drivers.isLoading ? (
      <TableSkeleton />
    ) : (
      <EcoRankingTable
        tableId="eco-efficiency-drivers"
        title={t('driving.driversRanking')}
        rows={driverRows}
        entityLabel={t('common.driver')}
        isFetching={drivers.isFetching}
      />
    ),
    vehicles: vehicles.isLoading ? (
      <TableSkeleton />
    ) : (
      <EcoRankingTable
        tableId="eco-efficiency-vehicles"
        title={t('driving.vehiclesRanking')}
        rows={vehicleRows}
        entityLabel={t('common.vehicle')}
        isFetching={vehicles.isFetching}
      />
    ),
  });

  return <PageBoard blocks={blocks} board={board} />;
}
