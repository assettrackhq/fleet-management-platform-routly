import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { replayWindow } from '@/components/replay';
import { ChartSkeleton, EmptyState } from '@/components/ui';
import { useVehicleSeries } from '@/hooks';
import { formatNumber } from '@/lib/locale';

const SeriesCharts = lazy(() => import('@/components/charts/SeriesCharts'));

const ONE_DECIMAL = { maximumFractionDigits: 1 };

interface FuelLevelChartProps {
  vehicleId: string;
  /** The event's moment; the chart covers `replayWindow` around it. */
  timestamp: string;
  /** The tank either side, in litres, where the detector recorded both. */
  levelBefore?: number | null;
  levelAfter?: number | null;
}

/**
 * The tank around a fill or a drain: the vehicle page's own fuel-level chart
 * over the replay window, with the event marked and the two recorded readings
 * above it. The row knows the values, so nothing else is fetched for them.
 */
export function FuelLevelChart({
  vehicleId,
  timestamp,
  levelBefore,
  levelAfter,
}: FuelLevelChartProps) {
  const { t } = useTranslation();
  const range = replayWindow(timestamp);
  const level = useVehicleSeries(vehicleId, { keys: 'fuelLevel', ...range });
  const series = level.data?.series ?? [];
  const hasLevel = series.some((line) => line.points.length > 0);
  const change =
    typeof levelBefore === 'number' && typeof levelAfter === 'number'
      ? t('recordTables.fuel.levelChange', {
          before: `${formatNumber(levelBefore, ONE_DECIMAL)} ${t('format.units.l')}`,
          after: `${formatNumber(levelAfter, ONE_DECIMAL)} ${t('format.units.l')}`,
        })
      : null;

  return (
    <section className="px-5 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1">
        <h3 className="text-sm font-semibold text-foreground">{t('recordTables.fuel.level')}</h3>
        {change && <p className="text-sm text-muted-foreground tabular-nums">{change}</p>}
      </div>
      {level.isLoading ? (
        <ChartSkeleton label={t('common.loadingChart')} />
      ) : hasLevel ? (
        <Suspense fallback={<ChartSkeleton label={t('common.loadingChart')} />}>
          <SeriesCharts
            series={series}
            labels={new Map([['fuelLevel', t('fleet.sensors.fuelLevel')]])}
            from={Date.parse(range.from)}
            to={Date.parse(range.to)}
            isLoading={level.isLoading}
            markAt={Date.parse(timestamp)}
          />
        </Suspense>
      ) : (
        <EmptyState title={t('recordTables.fuel.levelNoSeries')} />
      )}
    </section>
  );
}
