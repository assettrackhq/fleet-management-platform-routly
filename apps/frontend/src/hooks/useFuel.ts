import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  type FuelEventsParams,
  type FuelOverviewParams,
  type FuelQualityParams,
  type FuelTimeseriesParams,
  getFuelEvents,
  getFuelOverview,
  getFuelQuality,
  getFuelTimeseries,
} from '@/lib/api';
import { STALE_MEDIUM_MS, STALE_SHORT_MS } from '@/lib/constants';

export const fuelKeys = {
  all: ['fuel'] as const,
  overview: (params: FuelOverviewParams) => [...fuelKeys.all, 'overview', params] as const,
  events: (params: FuelEventsParams) => [...fuelKeys.all, 'events', params] as const,
  timeseries: (params: FuelTimeseriesParams) => [...fuelKeys.all, 'timeseries', params] as const,
  quality: (params: FuelQualityParams) => [...fuelKeys.all, 'quality', params] as const,
};

export function useFuelOverview(params: FuelOverviewParams, enabled = true) {
  return useQuery({
    queryKey: fuelKeys.overview(params),
    queryFn: () => getFuelOverview(params),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

export function useFuelEvents(params: FuelEventsParams, enabled = true) {
  return useQuery({
    queryKey: fuelKeys.events(params),
    queryFn: () => getFuelEvents(params),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: STALE_SHORT_MS,
  });
}

export function useFuelTimeseries(params: FuelTimeseriesParams, enabled = true) {
  return useQuery({
    queryKey: fuelKeys.timeseries(params),
    queryFn: () => getFuelTimeseries(params),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

export function useFuelQuality(params: FuelQualityParams, enabled = true) {
  return useQuery({
    queryKey: fuelKeys.quality(params),
    queryFn: () => getFuelQuality(params),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}
