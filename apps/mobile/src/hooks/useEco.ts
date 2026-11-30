import { useQuery } from '@tanstack/react-query';
import { ecoApi } from '@/api';
import type { EcoScoreParams } from '@/types';

const ecoKeys = {
  all: ['eco'] as const,
  fleet: (params: EcoScoreParams) => [...ecoKeys.all, 'fleet', params] as const,
  drivers: (params: EcoScoreParams) => [...ecoKeys.all, 'drivers', params] as const,
  vehicles: (params: EcoScoreParams) => [...ecoKeys.all, 'vehicles', params] as const,
  trips: (params: EcoScoreParams) => [...ecoKeys.all, 'trips', params] as const,
};

const ANALYTICS_STALE_TIME = 60 * 1000;

export function useEcoFleet(params: EcoScoreParams, enabled = true) {
  return useQuery({
    queryKey: ecoKeys.fleet(params),
    queryFn: () => ecoApi.getFleet(params),
    staleTime: ANALYTICS_STALE_TIME,
    enabled,
  });
}

export function useEcoDrivers(params: EcoScoreParams) {
  return useQuery({
    queryKey: ecoKeys.drivers(params),
    queryFn: () => ecoApi.getDrivers(params),
    staleTime: ANALYTICS_STALE_TIME,
  });
}

export function useEcoVehicles(params: EcoScoreParams) {
  return useQuery({
    queryKey: ecoKeys.vehicles(params),
    queryFn: () => ecoApi.getVehicles(params),
    staleTime: ANALYTICS_STALE_TIME,
  });
}
