import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import {
  type DrivingParams,
  type DrivingViolationsParams,
  getDrivingDaily,
  getDrivingMap,
  getDrivingSummary,
  getDrivingViolations,
  getTripDrivingScore,
} from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';

export const drivingKeys = {
  all: ['driving'] as const,
  summary: (p: DrivingParams) => [...drivingKeys.all, 'summary', p] as const,
  daily: (p: Omit<DrivingParams, 'by'>) => [...drivingKeys.all, 'daily', p] as const,
  violations: (p: DrivingViolationsParams) => [...drivingKeys.all, 'violations', p] as const,
  map: (p: DrivingParams) => [...drivingKeys.all, 'map', p] as const,
  trip: (id: string) => [...drivingKeys.all, 'trip', id] as const,
};

interface DrivingQueryOptions {
  enabled?: boolean;
  /**
   * Keep the previous answer on screen while a new one loads, so a refetch
   * (a criterion toggled off, a filter moved) dims the old numbers under an
   * "updating" badge instead of blanking them.
   */
  keepPrevious?: boolean;
}

export function useDrivingSummary(params: DrivingParams, options: DrivingQueryOptions = {}) {
  const { enabled = true, keepPrevious = false } = options;
  return useQuery({
    queryKey: drivingKeys.summary(params),
    queryFn: () => getDrivingSummary(params),
    enabled: enabled && !!params.from && !!params.to,
    staleTime: STALE_MEDIUM_MS,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  });
}

/**
 * One summary per period, in parallel — the driver card's weekly trend. Each
 * week is scored by the server over its own D and cost, never averaged
 * from daily scores in the browser.
 */
export function useDrivingSummaries(params: readonly DrivingParams[]) {
  return useQueries({
    queries: params.map((p) => ({
      queryKey: drivingKeys.summary(p),
      queryFn: () => getDrivingSummary(p),
      enabled: !!p.from && !!p.to,
      staleTime: STALE_MEDIUM_MS,
    })),
  });
}

/**
 * The organisation's criteria — slug, name and the stable `colorIndex` —
 * read from an unfiltered summary. A filtered summary lists only the criteria
 * asked for and renumbers their colours, so filter options and hues come from
 * here and stay put while the user narrows the view. Only the period keys the
 * cache: the list depends on the organisation profile, not on the scope.
 */
export function useDrivingCriteria(range: { from: string; to: string }) {
  const params: DrivingParams = { from: range.from, to: range.to, by: 'fleet' };
  return useQuery({
    queryKey: drivingKeys.summary(params),
    queryFn: () => getDrivingSummary(params),
    enabled: !!range.from && !!range.to,
    staleTime: STALE_MEDIUM_MS,
    select: (data) => data.criteria,
  });
}

export function useDrivingDaily(
  params: Omit<DrivingParams, 'by'>,
  options: DrivingQueryOptions = {}
) {
  const { enabled = true, keepPrevious = false } = options;
  return useQuery({
    queryKey: drivingKeys.daily(params),
    queryFn: () => getDrivingDaily(params),
    enabled: enabled && !!params.from && !!params.to,
    staleTime: STALE_MEDIUM_MS,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  });
}

/**
 * The violations feed as pages that grow on scroll. The cursor is opaque —
 * `getNextPageParam` hands the server's `nextCursor` back verbatim, and a
 * null means the feed is exhausted. Filter params (not the cursor) key the
 * cache, so changing a filter starts a new feed.
 */
export function useDrivingViolations(
  params: Omit<DrivingViolationsParams, 'cursor'>,
  enabled = true
) {
  return useInfiniteQuery({
    queryKey: drivingKeys.violations(params),
    queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
      getDrivingViolations({ ...params, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.page.nextCursor ?? undefined,
    enabled: enabled && !!params.from && !!params.to,
    staleTime: STALE_MEDIUM_MS,
  });
}

/** Clustered pins for the violations map (follow-up UI; hook only). */
export function useDrivingMap(params: DrivingParams, enabled = true) {
  return useQuery({
    queryKey: drivingKeys.map(params),
    queryFn: () => getDrivingMap(params),
    enabled: enabled && !!params.from && !!params.to,
    staleTime: STALE_MEDIUM_MS,
  });
}

/** One trip's Driving Score, by the trip's own mileage. */
export function useTripDrivingScore(tripId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: drivingKeys.trip(tripId ?? ''),
    queryFn: () => getTripDrivingScore(tripId!),
    enabled: enabled && !!tripId,
    staleTime: STALE_MEDIUM_MS,
  });
}
