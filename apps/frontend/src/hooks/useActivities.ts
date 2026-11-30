import { useQuery } from '@tanstack/react-query';
import { type ActivitiesQuery, getActivities, getActivitiesSummary, getActivity } from '@/lib/api';
import { activityDetailKeys } from '@/lib/queryKeys';

/** One activity, for its own page. */
export function useActivity(id: string | undefined) {
  return useQuery({
    queryKey: activityDetailKeys.detail(id),
    queryFn: () => getActivity(id as string),
    enabled: Boolean(id),
  });
}

const activityKeys = {
  all: ['activities'] as const,
  list: (query: ActivitiesQuery) => ['activities', 'list', query] as const,
  summary: (query: ActivitiesQuery) => ['activities', 'summary', query] as const,
};

export function useActivities(query: ActivitiesQuery = {}, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: activityKeys.list(query),
    queryFn: () => getActivities(query),
    enabled: options?.enabled ?? true,
    staleTime: 30 * 1000,
  });
}

/** Count and time per interval type over every match, not one page. */
export function useActivitiesSummary(query: ActivitiesQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: activityKeys.summary(query),
    queryFn: () => getActivitiesSummary(query),
    enabled: options?.enabled ?? true,
    staleTime: 30 * 1000,
  });
}
