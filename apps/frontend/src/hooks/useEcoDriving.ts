import { useQuery } from '@tanstack/react-query';
import {
  type EcoScoreParams,
  getEcoDrivers,
  getEcoFleet,
  getEcoTrips,
  getEcoVehicles,
} from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';

export const ecoKeys = {
  all: ['eco'] as const,
  drivers: (p: EcoScoreParams) => [...ecoKeys.all, 'drivers', p] as const,
  vehicles: (p: EcoScoreParams) => [...ecoKeys.all, 'vehicles', p] as const,
  fleet: (p: EcoScoreParams) => [...ecoKeys.all, 'fleet', p] as const,
  trips: (p: EcoScoreParams) => [...ecoKeys.all, 'trips', p] as const,
};

export function useEcoDrivers(params: EcoScoreParams, enabled = true) {
  return useQuery({
    queryKey: ecoKeys.drivers(params),
    queryFn: () => getEcoDrivers(params),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

export function useEcoVehicles(params: EcoScoreParams, enabled = true) {
  return useQuery({
    queryKey: ecoKeys.vehicles(params),
    queryFn: () => getEcoVehicles(params),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

export function useEcoFleet(params: EcoScoreParams, enabled = true) {
  return useQuery({
    queryKey: ecoKeys.fleet(params),
    queryFn: () => getEcoFleet(params),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}

export function useEcoTrips(params: EcoScoreParams, enabled = true) {
  return useQuery({
    queryKey: ecoKeys.trips(params),
    queryFn: () => getEcoTrips(params),
    enabled,
    staleTime: STALE_MEDIUM_MS,
  });
}
