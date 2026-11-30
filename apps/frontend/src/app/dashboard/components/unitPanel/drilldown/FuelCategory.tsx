import { Link } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { recordHref } from '@/components/records';
import { Card, ChartSkeleton } from '@/components/ui';
import { useFuelEvents, useVehicleSeries } from '@/hooks';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { formatNumber, formatTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import type { CategoryProps } from './types';

const SeriesCharts = lazy(() => import('@/components/charts/SeriesCharts'));

/**
 * The tank over the day — the vehicle page's own sensor chart — and the day's
 * fills and drains. A picked one is marked on the live map where it happened.
 */
export function FuelCategory({ vehicleId, window, item, onItem }: CategoryProps) {
  const { t } = useTranslation();
  const eventLabel = useEventTypeLabel();
  const level = useVehicleSeries(vehicleId, { keys: 'fuelLevel', ...window });
  const events = useFuelEvents({ vehicleId, ...window, page: 1, limit: 50 });
  const rows = events.data?.data ?? [];

  return (
    <div className="space-y-3 p-3">
      <Card className="gap-0 overflow-hidden py-0">
        <Suspense fallback={<ChartSkeleton label={t('common.loadingChart')} />}>
          <SeriesCharts
            series={level.data?.series ?? []}
            labels={new Map([['fuelLevel', t('fleet.sensors.fuelLevel')]])}
            from={Date.parse(window.from)}
            to={Date.parse(window.to)}
            isLoading={level.isLoading}
          />
        </Suspense>
      </Card>
      <Card className="gap-0 overflow-hidden py-0">
        {events.isLoading ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">{t('common.loading')}</p>
        ) : rows.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">{t('drilldown.fuel.none')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const picked = row.id === item;
              return (
                <li key={row.id} className={cn(picked && 'bg-muted')}>
                  <button
                    type="button"
                    onClick={() => onItem(picked ? undefined : row.id)}
                    aria-pressed={picked}
                    className="flex min-h-11 w-full items-center gap-3 px-3 py-1.5 text-left text-sm transition-colors hover:bg-muted/60"
                  >
                    <span className="w-12 shrink-0 text-muted-foreground tabular-nums">
                      {formatTime(Date.parse(row.timestamp))}
                    </span>
                    <span
                      className={cn(
                        'min-w-0 flex-1 truncate',
                        row.type === 'FUEL_DRAIN' ? 'text-error' : 'text-foreground'
                      )}
                    >
                      {eventLabel(row.type)}
                    </span>
                    {typeof row.volume === 'number' && (
                      <span className="shrink-0 text-foreground tabular-nums">
                        {formatNumber(row.volume, { maximumFractionDigits: 1 })}{' '}
                        {t('format.units.l')}
                      </span>
                    )}
                  </button>
                  {picked && (
                    <div className="px-3 pb-2">
                      <Link
                        to={recordHref('event', row.id) as never}
                        className="text-xs text-accent hover:underline"
                      >
                        {t('drilldown.events.open')}
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
