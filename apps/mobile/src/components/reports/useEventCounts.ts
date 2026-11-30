import { useQueries } from '@tanstack/react-query';
import { eventsApi, tripsApi } from '@/api';
import { TRIPS } from '@/components/timeline';
import { eventKeys, tripKeys } from '@/hooks';

/**
 * How many of each chosen thing happened over a period.
 *
 * One query per widget. Events ask for a single row: the list answers with a
 * `pagination.total`, so the count comes back without the hundred records
 * behind it. Trips are paged by cursor and count nothing, so they read
 * `totalTrips` off the summary. A counting endpoint would be one request
 * instead of six, and there is not one — and six requests of a kilobyte each
 * is not the thing worth adding an endpoint for.
 *
 * `useQueries` rather than a loop of `useQuery`, because the number of widgets
 * is the reader's choice and hooks cannot be called conditionally.
 */

const COUNT_ONLY = { limit: 1 } as const;

export interface EventCounts {
  counts: Record<string, number | undefined>;
  isLoading: boolean;
}

export function useEventCounts(
  types: readonly string[],
  range: { from: string; to: string },
  isEnabled = true
): EventCounts {
  const results = useQueries({
    queries: types.map((type) => {
      const params = { ...range, ...COUNT_ONLY };
      return type === TRIPS
        ? {
            queryKey: [...tripKeys.all, 'summary', range] as const,
            queryFn: async () => (await tripsApi.getSummary(range.from, range.to)).totalTrips,
            enabled: isEnabled,
            staleTime: 60 * 1000,
          }
        : {
            queryKey: eventKeys.list({ ...params, types: type }),
            queryFn: async () =>
              (await eventsApi.getAll({ ...params, types: type })).pagination.total,
            enabled: isEnabled,
            staleTime: 60 * 1000,
          };
    }),
  });

  const counts: Record<string, number | undefined> = {};
  types.forEach((type, index) => {
    counts[type] = results[index]?.data;
  });

  return { counts, isLoading: results.some((result) => result.isLoading) };
}
