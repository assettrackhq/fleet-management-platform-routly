import { useQuery } from '@tanstack/react-query';
import { drivingApi } from '@/api';
import type { DrivingSummaryParams } from '@/types';

const drivingKeys = {
  all: ['driving'] as const,
  summary: (params: DrivingSummaryParams) => [...drivingKeys.all, 'summary', params] as const,
};

const ANALYTICS_STALE_TIME = 60 * 1000;

export function useDrivingSummary(params: DrivingSummaryParams, enabled = true) {
  return useQuery({
    queryKey: drivingKeys.summary(params),
    queryFn: () => drivingApi.getSummary(params),
    staleTime: ANALYTICS_STALE_TIME,
    enabled,
  });
}
