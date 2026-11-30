import { useQuery } from '@tanstack/react-query';
import { fuelApi } from '@/api';
import type { FuelEventsParams, FuelOverviewParams, FuelTimeseriesParams } from '@/types';

const fuelKeys = {
  all: ['fuel'] as const,
  overview: (params: FuelOverviewParams) => [...fuelKeys.all, 'overview', params] as const,
  events: (params: FuelEventsParams) => [...fuelKeys.all, 'events', params] as const,
  timeseries: (params: FuelTimeseriesParams) => [...fuelKeys.all, 'timeseries', params] as const,
};

/**
 * Fuel figures are aggregated over a window that has already closed, so they
 * do not move while being read. A minute of staleness costs nothing and saves
 * the aggregation running again every time a chip is tapped.
 */
const ANALYTICS_STALE_TIME = 60 * 1000;

export function useFuelOverview(params: FuelOverviewParams, enabled = true) {
  return useQuery({
    queryKey: fuelKeys.overview(params),
    queryFn: () => fuelApi.getOverview(params),
    staleTime: ANALYTICS_STALE_TIME,
    enabled,
  });
}

export function useFuelEvents(params: FuelEventsParams) {
  return useQuery({
    queryKey: fuelKeys.events(params),
    queryFn: () => fuelApi.getEvents(params),
    staleTime: ANALYTICS_STALE_TIME,
  });
}

export function useFuelTimeseries(params: FuelTimeseriesParams) {
  return useQuery({
    queryKey: fuelKeys.timeseries(params),
    queryFn: () => fuelApi.getTimeseries(params),
    enabled: !!params.vehicleId,
    staleTime: ANALYTICS_STALE_TIME,
  });
}
