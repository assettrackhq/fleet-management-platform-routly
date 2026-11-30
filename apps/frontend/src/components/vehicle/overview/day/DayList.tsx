import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useMapFocus } from '@/components/vehicle/mapFocus';
import type { Activity } from '@/lib/api';
import { formatDistance, formatDuration } from '@/lib/formatters';
import { formatTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { SEGMENT_FILL, type SegmentKind } from './segments';
import { placeOfStop, type TripSpan, tripFor } from './tripMatch';

/** The intervals the list shows, and the strip colour each one wears. */
const LISTED: Record<string, SegmentKind> = {
  trip: 'moving',
  idle: 'idle',
  parking: 'parking',
  stop: 'parking',
};

interface DayListProps {
  activities: Activity[];
  trips: TripSpan[];
  now: number;
  /**
   * Where a trip row picks the trip instead of opening its page: the unit
   * panel's timeline, which draws the picked trip on the live map beside it.
   */
  onPickTrip?: (tripId: string) => void;
  pickedTrip?: string;
}

const ROW =
  'grid grid-cols-[4.75rem_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-1.5 text-sm sm:grid-cols-[4.75rem_6rem_minmax(0,1fr)_5rem_4.5rem_1rem]';

/**
 * The day under the strip, newest first: time, what, where, how long, how far,
 * and the way into its own page.
 */
export function DayList({ activities, trips, now, onPickTrip, pickedTrip }: DayListProps) {
  const { t } = useTranslation();
  const { setFocus } = useMapFocus();
  const rows = activities
    .filter((activity) => activity.type in LISTED)
    .sort((a, b) => Date.parse(b.begin) - Date.parse(a.begin));

  if (rows.length === 0) {
    return <p className="px-3 py-4 text-sm text-muted-foreground">{t('vehiclePage.day.empty')}</p>;
  }

  return (
    <ul className="divide-y divide-border">
      {rows.map((activity) => {
        const kind = LISTED[activity.type];
        const begin = Date.parse(activity.begin);
        const end = activity.end ? Date.parse(activity.end) : now;
        const trip = activity.type === 'trip' ? tripFor(activity, trips, now) : null;
        const place =
          activity.type === 'trip'
            ? trip?.startAddress && trip.endAddress
              ? `${trip.startAddress} → ${trip.endAddress}`
              : null
            : placeOfStop(activity, trips);
        const distance = activity.metrics.distance;

        const cells: ReactNode = (
          <>
            <span className="text-muted-foreground tabular-nums">
              {formatTime(begin)}
              {activity.end ? null : (
                <span aria-hidden="true" className="ml-1 text-success">
                  ●
                </span>
              )}
            </span>
            <span className="flex min-w-0 items-center gap-1.5 max-sm:col-start-2 max-sm:row-start-1">
              <span className={cn('size-2.5 shrink-0 rounded-sm', SEGMENT_FILL[kind])} />
              <span className="truncate">
                {t(`vehiclePage.day.type.${activity.type}` as 'vehiclePage.day.type.trip')}
              </span>
            </span>
            <span className="truncate text-muted-foreground max-sm:col-span-2 max-sm:col-start-2">
              {place ?? '—'}
            </span>
            <span className="text-right tabular-nums max-sm:col-start-3 max-sm:row-start-1">
              {formatDuration((end - begin) / 1000)}
            </span>
            <span className="text-right text-muted-foreground tabular-nums max-sm:hidden">
              {typeof distance === 'number' ? formatDistance(distance) : ''}
            </span>
            <span className="max-sm:hidden">
              <ChevronRight className="size-4 text-muted-foreground" />
            </span>
          </>
        );

        return (
          <li
            key={activity.id}
            // Pointer or keyboard: the row's stretch lights on the mini-map.
            onMouseEnter={() => setFocus({ span: { from: begin, to: end } })}
            onMouseLeave={() => setFocus(null)}
            onFocus={() => setFocus({ span: { from: begin, to: end } })}
            onBlur={() => setFocus(null)}
          >
            {/* The grid sits inside the link: on touch screens the base styles
              make a list item's link a flex row, which would undo it. A trip
              opens its trip page; an idle or a stop its own, on the replay. */}
            {trip && onPickTrip ? (
              <button
                type="button"
                onClick={() => onPickTrip(trip.id)}
                aria-pressed={trip.id === pickedTrip}
                className={cn(
                  'block w-full text-left transition-colors hover:bg-muted/60',
                  trip.id === pickedTrip && 'bg-muted'
                )}
              >
                <span className={cn(ROW, 'w-full')}>{cells}</span>
              </button>
            ) : trip ? (
              <Link
                to="/dashboard/trips/$id"
                params={{ id: trip.id }}
                className="block transition-colors hover:bg-muted/60"
              >
                <span className={cn(ROW, 'w-full')}>{cells}</span>
              </Link>
            ) : (
              <Link
                to="/dashboard/activities/$id"
                params={{ id: activity.id }}
                className="block transition-colors hover:bg-muted/60"
              >
                <span className={cn(ROW, 'w-full')}>{cells}</span>
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
