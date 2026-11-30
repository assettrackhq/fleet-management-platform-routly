import { Award, Clock, Gauge, Route, Timer } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, StatStrip, type StripFigure } from '@/components/ui';
import { DayList } from '@/components/vehicle/overview/day/DayList';
import { DayStrip } from '@/components/vehicle/overview/day/DayStrip';
import { buildDaySegments, dayBounds } from '@/components/vehicle/overview/day/segments';
import { useActivities, useTrips } from '@/hooks';
import { useNow } from '@/hooks/useNow';
import { formatDistance, formatDuration, formatSpeed } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { dayScore } from './dayScore';
import { TripStats } from './TripStats';
import type { CategoryProps } from './types';

/**
 * The day's trips: a summary, then the vehicle page's day strip and timeline
 * with the stops between trips. A trip row picks the trip — its track goes on
 * the live map, its figures above the timeline — instead of leaving the map.
 */
export function TripsCategory({ vehicleId, window, day, item, onItem, towed }: CategoryProps) {
  const { t } = useTranslation();
  const now = useNow();
  const bounds = useMemo(() => dayBounds(day), [day]);
  const activities = useActivities({ vehicleId, ...window, limit: 500 });
  // A towed asset has no driver to score.
  const trips = useTrips({ vehicleId, ...window, limit: 100, withDrivingScore: !towed });

  const rows = useMemo(() => activities.data?.data ?? [], [activities.data]);
  const list = useMemo(() => trips.data?.data ?? [], [trips.data]);
  const segments = useMemo(() => buildDaySegments(rows, day, now), [rows, day, now]);
  const score = towed ? null : dayScore(list);

  const figures: StripFigure[] = [
    {
      key: 'trips',
      icon: Gauge,
      label: t('vehiclePage.figures.trips'),
      value: formatNumber(list.length),
    },
    {
      key: 'distance',
      icon: Route,
      label: t('vehiclePage.figures.distance'),
      value: formatDistance(list.reduce((sum, trip) => sum + trip.distance, 0)),
    },
    {
      key: 'driving',
      icon: Clock,
      label: t('vehiclePage.figures.moving'),
      value: formatDuration(list.reduce((sum, trip) => sum + trip.duration, 0)),
    },
    {
      key: 'maxSpeed',
      icon: Timer,
      label: t('common.maxSpeed'),
      value: list.length > 0 ? formatSpeed(Math.max(...list.map((trip) => trip.maxSpeed))) : '—',
    },
  ];
  if (!towed) {
    figures.push({
      key: 'score',
      icon: Award,
      label: t('vehiclePage.driving.score'),
      value: score === null ? '—' : formatNumber(score),
    });
  }

  const picked = item ? list.find((trip) => trip.id === item) : undefined;

  return (
    <div className="space-y-3 p-3">
      <StatStrip dense isLoading={trips.isLoading} figures={figures} />
      {item && (
        <TripStats
          tripId={item}
          score={picked?.drivingScore?.score ?? null}
          towed={towed}
          onClose={() => onItem(undefined)}
        />
      )}
      <Card className="gap-0 overflow-hidden py-0">
        <div className="border-b border-border p-3">
          <DayStrip segments={segments} bounds={bounds} />
        </div>
        {activities.isLoading ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">{t('common.loading')}</p>
        ) : (
          <DayList
            activities={rows}
            trips={list}
            now={now}
            pickedTrip={item}
            // The picked row again lets it go.
            onPickTrip={(tripId) => onItem(tripId === item ? undefined : tripId)}
          />
        )}
      </Card>
    </div>
  );
}
