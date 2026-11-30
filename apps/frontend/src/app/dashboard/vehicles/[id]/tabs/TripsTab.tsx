import { Clock, Gauge, Route } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { StatStrip } from '@/components/ui';
import { useInfiniteTrips, useTripsSummary, useUpdateTrip } from '@/hooks';
import type { TripType } from '@/lib/api';
import { formatDistance, formatDuration } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { TripList } from '../../../trips/components';

interface TripsTabProps {
  vehicleId: string;
  range: { from: string; to: string };
}

/**
 * "Trips": the logbook for this vehicle and period, under its totals. The
 * list is the trips page's own, scrolling inside its card.
 */
export function TripsTab({ vehicleId, range }: TripsTabProps) {
  const { t } = useTranslation();
  const summary = useTripsSummary({ ...range, vehicleId });
  const query = useMemo(
    () => ({ ...range, vehicleIds: [vehicleId], limit: 50, withDrivingScore: true }),
    [range, vehicleId]
  );
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteTrips(query);
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);
  const update = useUpdateTrip();
  const trips = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);

  const setType = async (tripId: string, tripType: TripType) => {
    try {
      await update.mutateAsync({ id: tripId, data: { tripType } });
      toast.success(t('trips.typeUpdated'));
    } catch {
      toast.error(t('trips.typeUpdateFailed'));
    }
  };

  const totals = summary.data;
  return (
    <div className="space-y-3">
      <StatStrip
        dense
        isLoading={summary.isLoading}
        figures={[
          {
            key: 'trips',
            icon: Gauge,
            label: t('vehiclePage.figures.trips'),
            value: formatNumber(totals?.totalTrips ?? 0),
          },
          {
            key: 'distance',
            icon: Route,
            label: t('vehiclePage.figures.distance'),
            value: formatDistance(totals?.totalDistance ?? 0),
          },
          {
            key: 'duration',
            icon: Clock,
            label: t('vehiclePage.figures.moving'),
            value: formatDuration(totals?.totalDuration ?? 0),
          },
        ]}
      />
      <div className="flex flex-col md:max-h-[70vh]">
        <TripList
          trips={trips}
          isLoading={isLoading}
          hasMore={!!hasNextPage}
          isLoadingMore={isFetchingNextPage}
          onLoadMore={loadMore}
          onTypeChange={setType}
        />
      </div>
    </div>
  );
}
