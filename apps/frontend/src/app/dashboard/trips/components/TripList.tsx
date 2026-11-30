import { LoadingState } from '@routly/ui';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, Spinner } from '@/components/ui';
import type { TripResponse, TripType } from '@/lib/api';
import { formatDistance } from '@/lib/formatters';
import { formatDateTime } from '@/lib/locale';
import { TripRow } from './TripRow';

interface TripListProps {
  trips: TripResponse[];
  isLoading: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onTypeChange: (tripId: string, type: TripType) => void;
}

interface Day {
  key: string;
  date: Date;
  trips: TripResponse[];
  distance: number;
}

const DAY_HEADING: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };

/** Trips arrive newest first, so a day's trips are already next to each other. */
function byDay(trips: TripResponse[]): Day[] {
  const days: Day[] = [];
  for (const trip of trips) {
    const date = new Date(trip.startTime);
    const key = date.toDateString();
    let day = days.at(-1);
    if (day?.key !== key) {
      day = { key, date, trips: [], distance: 0 };
      days.push(day);
    }
    day.trips.push(trip);
    day.distance += trip.distance;
  }
  return days;
}

/**
 * The logbook as one list that loads more as it nears the end, grouped under
 * a heading per day that stays pinned while its trips scroll past.
 *
 * It is not a table paged twenty-five at a time: "Page 1 of 3" and a Next
 * button are a poor way to find what was driven last Tuesday. A logbook is read
 * by scrolling back through days, so it scrolls, and the day heading carries
 * what a date column would repeat on every row along with the day's count and
 * distance.
 */
export function TripList({
  trips,
  isLoading,
  hasMore,
  isLoadingMore,
  onLoadMore,
  onTypeChange,
}: TripListProps) {
  const { t } = useTranslation();
  const days = useMemo(() => byDay(trips), [trips]);
  const sentinel = useRef<HTMLDivElement>(null);

  // The next page is asked for a little before the end comes into view, so a
  // steady scroll does not stop to wait. The button below does the same for a
  // keyboard, and for a browser without the observer.
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || isLoadingMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, onLoadMore]);

  if (isLoading || trips.length === 0) {
    return (
      <Card className="gap-0 py-0">
        {isLoading ? (
          <LoadingState label={t('trips.loading')} />
        ) : (
          <EmptyState title={t('trips.notFound')} />
        )}
      </Card>
    );
  }

  return (
    // `md:min-h-0 md:flex-1` is the half of `PageBody fill` that lives at the
    // call site: the list takes the height left over and scrolls inside it.
    <Card className="@container gap-0 overflow-hidden py-0 md:flex md:min-h-0 md:flex-1">
      <div className="scrollbar-thin md:min-h-0 md:flex-1 md:overflow-y-auto">
        {days.map((day, index) => (
          <section key={day.key} aria-label={formatDateTime(day.date, DAY_HEADING)}>
            <h2 className="sticky top-0 z-20 flex items-baseline gap-2 border-b border-border bg-card/95 px-4 py-2 text-xs backdrop-blur-sm">
              <span className="font-semibold text-foreground first-letter:uppercase">
                {formatDateTime(day.date, DAY_HEADING)}
              </span>
              <span className="ml-auto text-muted-foreground tabular-nums">
                {/* The last day loaded may continue on the next page; summed
                    from the rows so far, its total read as the day's own —
                    "50 trips" on a day of 125. */}
                {hasMore && index === days.length - 1
                  ? t('trips.dayPartial', { count: day.trips.length })
                  : `${t('kpi.trips', { count: day.trips.length })} · ${formatDistance(day.distance)}`}
              </span>
            </h2>
            <ul className="divide-y divide-border">
              {day.trips.map((trip) => (
                <TripRow key={trip.id} trip={trip} onTypeChange={onTypeChange} />
              ))}
            </ul>
          </section>
        ))}

        <div ref={sentinel} className="flex justify-center border-t border-border p-3">
          {hasMore ? (
            <Button variant="ghost" size="sm" onClick={onLoadMore} disabled={isLoadingMore}>
              {isLoadingMore ? <Spinner size="sm" /> : null}
              {t('trips.loadMore')}
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">{t('trips.endOfList')}</span>
          )}
        </div>
      </div>
    </Card>
  );
}
