import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useTripsSummary } from '@/hooks';
import type { TripType } from '@/lib/api';
import { formatDistance, formatDuration } from '@/lib/formatters';

export interface TripsExportFilters {
  vehicleIds?: string[];
  tripTypes?: TripType[];
  driverId?: string;
  groupId?: string;
  minDistance?: number;
}

/**
 * The footer totals follow the same filters as the rows. Without a range the
 * summary endpoint has nothing to total, so there is no footer either.
 */
export function useTripsTotals(
  range: { from: string; to: string } | null,
  filters: TripsExportFilters
) {
  const { t } = useTranslation();

  const { data: summary } = useTripsSummary(
    { ...(range ?? { from: '', to: '' }), ...filters },
    { enabled: range !== null }
  );

  const footerTotals = useMemo(
    () =>
      summary
        ? `${t('trips.totalsTrips', { count: summary.totalTrips })} · ${t('trips.totalsDistance', {
            value: formatDistance(summary.totalDistance),
          })} · ${t('trips.totalsDuration', { value: formatDuration(summary.totalDuration) })}`
        : null,
    [summary, t]
  );

  // The list counts nothing (it is paged by cursor); the summary is the one total.
  return { footerTotals, total: summary?.totalTrips ?? null };
}
