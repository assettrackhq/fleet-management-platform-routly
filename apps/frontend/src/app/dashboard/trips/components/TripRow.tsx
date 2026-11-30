import { Link } from '@tanstack/react-router';
import { ChevronRight, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ScoreBadge } from '@/components/scoring/ScoreBadge';
import type { TripResponse, TripType } from '@/lib/api';
import { formatDistance, formatDuration, formatSpeed } from '@/lib/formatters';
import { formatTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { TripTypeSelect } from './TripTypeSelect';

interface TripRowProps {
  trip: TripResponse;
  onTypeChange: (tripId: string, type: TripType) => void;
}

/**
 * One trip, laid out by the list's own width rather than the window's.
 *
 * Wide, it is a row of columns that line up down the day. In between — a
 * laptop with the sidebar open — it folds to two lines, the figures under the
 * vehicle and the type under the time. On a phone the fields stack: vehicle and
 * time, the route at full width, then the figures and the type. The table this
 * replaced kept its six columns at every width and scrolled sideways, which
 * hid the trip type behind the edge of the card.
 *
 * The whole row opens the trip; the vehicle link and the type select sit above
 * that link so they still do their own thing.
 */
const ROW = cn(
  'relative grid items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-muted/50',
  'grid-cols-[minmax(0,1fr)_auto_auto]',
  "[grid-template-areas:'vehicle_time_go'_'route_route_route'_'stats_type_type']",
  '@xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto_auto]',
  "@xl:[grid-template-areas:'vehicle_route_time_go'_'stats_route_type_go']",
  '@3xl:grid-cols-[6.5rem_minmax(0,11rem)_minmax(0,1fr)_14rem_7rem_1rem]',
  "@3xl:[grid-template-areas:'time_vehicle_route_stats_type_go']"
);

export function TripRow({ trip, onTypeChange }: TripRowProps) {
  const { t } = useTranslation();

  return (
    <li className={ROW}>
      <div className="text-sm text-muted-foreground tabular-nums [grid-area:time] @3xl:text-foreground">
        {formatTime(new Date(trip.startTime))} → {formatTime(new Date(trip.endTime))}
      </div>

      <Link
        to="/dashboard/vehicles/$id"
        params={{ id: trip.vehicleId }}
        className="relative z-10 flex min-w-0 flex-col items-start justify-self-start [grid-area:vehicle] hover:text-accent"
      >
        <div className="truncate text-sm font-medium">{trip.vehicle.name}</div>
        {/* A fleet that names its vehicles by plate would read the plate twice. */}
        {trip.vehicle.plateNumber !== trip.vehicle.name ? (
          <div className="truncate text-xs text-muted-foreground">{trip.vehicle.plateNumber}</div>
        ) : null}
      </Link>

      <div className="flex min-w-0 items-start gap-2 text-sm [grid-area:route]">
        <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <div className="truncate">{trip.startAddress || t('trips.unknownAddress')}</div>
          <div className="truncate text-muted-foreground">
            → {trip.endAddress || t('trips.unknownAddress')}
          </div>
        </div>
      </div>

      {/* No glyph per figure: the units already say which is which, and the
          three glyphs were what pushed the figures onto a second line. */}
      <div className="flex gap-x-3 text-sm whitespace-nowrap tabular-nums [grid-area:stats] @3xl:grid @3xl:grid-cols-[5rem_4.5rem_4.5rem] @3xl:gap-x-0">
        <span title={t('common.distance')}>{formatDistance(trip.distance)}</span>
        <span className="text-muted-foreground" title={t('common.duration')}>
          {formatDuration(trip.duration)}
        </span>
        <span className="text-muted-foreground" title={t('common.maxSpeed')}>
          {formatSpeed(trip.maxSpeed)}
        </span>
        {trip.drivingScore ? (
          <span title={t('driving.tripScore')}>
            <ScoreBadge level={trip.drivingScore.level} score={trip.drivingScore.score} />
          </span>
        ) : null}
      </div>

      <div className="relative z-10 justify-self-end [grid-area:type] @3xl:justify-self-start">
        <TripTypeSelect value={trip.tripType} onChange={(type) => onTypeChange(trip.id, type)} />
      </div>

      <Link
        to="/dashboard/trips/$id"
        params={{ id: trip.id }}
        aria-label={t('trips.viewDetails')}
        className="text-muted-foreground [grid-area:go] after:absolute after:inset-0 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ChevronRight className="size-4" />
      </Link>
    </li>
  );
}
