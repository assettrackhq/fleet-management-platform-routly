import { AlertTriangle, Clock, Route, Truck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatStrip, type StripFigure } from '@/components/ui';
import type { FleetSummary as FleetSummaryData } from '@/lib/api/vehicles';
import { formatDistance, formatDuration } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { stateTextClass } from '@/lib/stateAppearance';
import { cn } from '@/lib/utils';

interface FleetSummaryProps {
  summary?: FleetSummaryData;
  isLoading?: boolean;
}

/**
 * Today's fleet in one strip above the table.
 *
 * It was five cards in two rows with a coloured tile per figure, and half of
 * it repeated the screen: "17 moving, 2 offline" and a whole "Moving now"
 * card said what the map legend says directly beneath them. What is left is
 * what the table cannot show — how many vehicles, how far they went today,
 * what went wrong, how long they idled — each as one line of figure and
 * qualifier.
 *
 * Under it, how many units hold each state the unit list shows, counted over
 * the whole fleet by the server rather than over the page below: the states
 * Event setup configures, in the legend's order and colours. A towed asset is
 * never counted idling, as it never wears the chip.
 */
export function FleetSummary({ summary, isLoading }: FleetSummaryProps) {
  const { t } = useTranslation();
  const stats = summary?.dailyStats;
  const incidents = stats ? stats.speedingEvents + stats.harshEvents : 0;

  const figures: StripFigure[] = [
    {
      key: 'vehicles',
      icon: Truck,
      label: t('kpi.vehicles'),
      value: formatNumber(summary?.total ?? 0),
    },
    {
      key: 'distance',
      icon: Route,
      label: t('kpi.distance'),
      value: formatDistance(stats?.distance ?? 0, { compact: true }),
      detail: t('kpi.trips', { count: stats?.trips ?? 0 }),
    },
    {
      key: 'incidents',
      icon: AlertTriangle,
      label: t('kpi.incidents'),
      value: formatNumber(incidents),
      detail: t('kpi.speeding', { count: stats?.speedingEvents ?? 0 }),
      iconClassName:
        (stats?.speedingEvents ?? 0) > 50
          ? 'text-error'
          : incidents > 0
            ? 'text-warning'
            : undefined,
    },
    {
      key: 'idle',
      icon: Clock,
      label: t('kpi.idleTime'),
      value: formatDuration((stats?.idleMinutes ?? 0) * 60),
    },
  ];

  const states = summary?.stateCounts ?? [];
  return (
    <div className="mb-4 space-y-2">
      <StatStrip figures={figures} isLoading={isLoading || !summary} />
      {states.length > 0 && (
        <ul
          aria-label={t('fleet.stateCounts')}
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"
        >
          {states.map((state) => (
            <li key={state.slug} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn(
                  'inline-block size-2 shrink-0 rounded-full bg-current',
                  stateTextClass(state.color)
                )}
              />
              <span>{state.name}</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatNumber(state.count)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
