import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { usePeriodTotals } from '@/components/vehicle/overview/periodTotals';
import { useTripsSummary } from '@/hooks/useTrips';
import { toIsoRange } from '@/lib/dates';
import { formatDuration } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';

interface TodayWidgetProps {
  vehicleId: string;
  range: { from: string; to: string };
  /** An `UNPOWERED` asset has no engine to idle, so no idle figure. */
  towed?: boolean;
}

/** Today so far: trips, distance, driving time, idle. The reader's day, like the strip. */
export function TodayWidget({ vehicleId, range, towed = false }: TodayWidgetProps) {
  const { t } = useTranslation();
  const trips = useTripsSummary({ ...range, vehicleId });
  // The totals clip intervals at the window's instants, so the bare `YYYY-MM-DD`
  // days must become the reader's midnight-to-midnight; parsed as they are, the
  // window was zero-long and every edge interval came out negative.
  const window = useMemo(() => toIsoRange(range.from, range.to), [range.from, range.to]);
  const intervals = usePeriodTotals(vehicleId, window);

  const idleSeconds = intervals.totals.get('idle')?.seconds ?? 0;
  const drivingSeconds = intervals.totals.get('trip')?.seconds ?? 0;

  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
      <div>
        <dt className="text-2xs text-muted-foreground">{t('eco.trips')}</dt>
        <dd className="text-sm font-medium text-foreground tabular-nums">
          {formatNumber(trips.data?.totalTrips ?? 0)}
        </dd>
      </div>
      <div>
        <dt className="text-2xs text-muted-foreground">{t('common.distance')}</dt>
        <dd className="text-sm font-medium text-foreground tabular-nums">
          {formatNumber(trips.data?.totalDistance ?? 0)} {t('format.units.km')}
        </dd>
      </div>
      <div>
        <dt className="text-2xs text-muted-foreground">{t('vehiclePage.figures.moving')}</dt>
        <dd className="text-sm text-foreground tabular-nums">{formatDuration(drivingSeconds)}</dd>
      </div>
      {!towed && (
        <div>
          <dt className="text-2xs text-muted-foreground">{t('vehiclePage.figures.idle')}</dt>
          <dd className="text-sm text-foreground tabular-nums">{formatDuration(idleSeconds)}</dd>
        </div>
      )}
    </dl>
  );
}
