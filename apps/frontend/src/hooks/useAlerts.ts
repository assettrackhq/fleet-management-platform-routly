import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { type AlertsQuery, type AlertsResponse, getAlerts, updateAlertStatus } from '@/lib/api';
import { STALE_SHORT_MS } from '@/lib/constants';

/** The two ends an alert can be moved to; NEW is not one, by API design. */
export type AlertAction = 'ACKNOWLEDGED' | 'RESOLVED';

const alertKeys = {
  all: ['alerts'] as const,
  list: (query: AlertsQuery) => ['alerts', 'list', query] as const,
};

/** The rows of every page loaded; the counts and facets are the filter's, the same on each. */
function flattenAlerts({ pages }: InfiniteData<AlertsResponse, string | undefined>) {
  return {
    alerts: pages.flatMap((page) => page.data),
    counts: pages[0]?.counts ?? {},
    facets: pages[0]?.facets,
  };
}

/**
 * Keyset pages, newest first: the list grows by `fetchNextPage`, one cursor at a time.
 * Polls at the same rate as the bell. An alerts panel that only updates on a
 * page reload is a list of things that were wrong when you opened it.
 */
export function useAlerts(query: AlertsQuery = {}) {
  return useInfiniteQuery({
    queryKey: alertKeys.list(query),
    queryFn: ({ pageParam }) => getAlerts({ ...query, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: flattenAlerts,
    refetchInterval: STALE_SHORT_MS,
    placeholderData: (previous) => previous,
  });
}

export function useUpdateAlertStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AlertAction }) =>
      updateAlertStatus(id, status),
    // Every list is invalidated, not just the one on screen: acknowledging
    // moves the row between tabs, so the counts on all of them are now wrong.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: alertKeys.all }),
  });
}

/**
 * The same change across a selection.
 *
 * Nine rows with two links each was the whole of "clear the overnight alerts":
 * eighteen clicks, each one its own request and its own chance to lose your
 * place when the list re-sorted underneath you. This is one action and one
 * refetch.
 *
 * note: one request per alert — the API has no bulk route, so a `PATCH
 * /v1/alerts` taking a list of ids is the upgrade. Until then the fan-out runs
 * six at a time rather than all at once, so selecting a hundred rows does not
 * put a hundred requests on the wire in the same tick; and it settles rather
 * than races, so one rejection does not hide the forty that worked.
 */
const BATCH = 6;

export function useBulkAlertStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: AlertAction }) => {
      let failed = 0;
      for (let from = 0; from < ids.length; from += BATCH) {
        const outcomes = await Promise.allSettled(
          ids.slice(from, from + BATCH).map((id) => updateAlertStatus(id, status))
        );
        failed += outcomes.filter((outcome) => outcome.status === 'rejected').length;
      }
      return { done: ids.length - failed, failed };
    },
    // Settled, not success: a partial failure still moved some rows, and the
    // list on screen is wrong either way.
    onSettled: () => queryClient.invalidateQueries({ queryKey: alertKeys.all }),
  });
}
