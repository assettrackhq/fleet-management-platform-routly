import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartSkeleton, EmptyState } from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useVehicleSeries } from '@/hooks';
import type { VehicleState } from '@/lib/api';
import { chartKeys } from './chartKeys';
import { clampWindow } from './clampWindow';
import { SectionCard } from './SectionCard';

const SeriesCharts = lazy(() => import('@/components/charts/SeriesCharts'));

/** The series endpoint takes at most this many keys, over at most this many days. */
const MAX_KEYS = 8;
const MAX_SERIES_DAYS = 31;
const DEFAULT_KEYS = ['speed', 'fuelLevel'];

interface SensorChartsProps {
  vehicleId: string;
  state: VehicleState | undefined;
  range: { from: string; to: string };
  /** Whether the reader may see raw parameters, which is what a mapped sensor charts as. */
  canSeeRaw: boolean;
}

/**
 * Chosen sensors over the page's period, one chart each on a shared time
 * axis — units differ too much for one — with a hover that follows across
 * all of them. A period past the series limit is cut to its last days, and
 * the card says so.
 */
export function SensorCharts({ vehicleId, state, range, canSeeRaw }: SensorChartsProps) {
  const { t } = useTranslation();
  const options = useMemo(() => chartKeys(state, t, canSeeRaw), [state, t, canSeeRaw]);
  const [picked, setPicked] = useState<string[] | null>(null);
  const keys = (picked ?? DEFAULT_KEYS).filter((key) => options.some((o) => o.value === key));
  const window = useMemo(() => clampWindow(range, MAX_SERIES_DAYS), [range]);
  const series = useVehicleSeries(
    vehicleId,
    { keys: keys.join(','), from: window.from, to: window.to },
    { enabled: keys.length > 0 }
  );
  const labels = useMemo(() => new Map(options.map((o) => [o.value, o.label])), [options]);

  return (
    <SectionCard
      title={t('vehiclePage.data.charts')}
      notice={
        window.clamped ? t('vehiclePage.data.clamped', { count: MAX_SERIES_DAYS }) : undefined
      }
      actions={
        <MultiSelectCombobox
          options={options}
          value={keys}
          onChange={(next) => setPicked(next.slice(0, MAX_KEYS))}
          placeholder={t('vehiclePage.data.pickSensors')}
          showSelectAll={false}
          maxDisplayItems={2}
          className="w-64 max-sm:w-full"
        />
      }
    >
      {keys.length === 0 ? (
        <EmptyState title={t('vehiclePage.data.pickSensors')} />
      ) : (
        <Suspense fallback={<ChartSkeleton label={t('common.loadingChart')} />}>
          <SeriesCharts
            series={series.data?.series ?? []}
            labels={labels}
            from={Date.parse(window.from)}
            to={Date.parse(window.to)}
            isLoading={series.isLoading}
          />
        </Suspense>
      )}
    </SectionCard>
  );
}
