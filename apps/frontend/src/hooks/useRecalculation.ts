import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type FuelRecalculation,
  getFuelRecalculation,
  getTripRecalculation,
  startFuelRecalculation,
  startTripRecalculation,
} from '@/lib/api';
import { fuelKeys } from './useFuel';
import { tripKeys } from './useTrips';

/** What a background recalculation re-runs: fills and drains (#114), or trips (#115). */
export type RecalculationModule = 'fuel' | 'trip';

const MODULES = {
  fuel: { start: startFuelRecalculation, current: getFuelRecalculation, refresh: fuelKeys.all },
  trip: { start: startTripRecalculation, current: getTripRecalculation, refresh: tripKeys.all },
} as const;

const recalculationKey = (module: RecalculationModule) => [module, 'recalculation'] as const;

/** The organisation's latest recalculation of one module, polled while one runs. */
export function useRecalculation(module: RecalculationModule, enabled = true) {
  return useQuery<FuelRecalculation | null>({
    queryKey: recalculationKey(module),
    queryFn: MODULES[module].current,
    enabled,
    refetchInterval: (query) => (query.state.data?.state === 'running' ? 2000 : false),
  });
}

/** Starts one; what it rewrites is read again. */
export function useStartRecalculation(module: RecalculationModule) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: MODULES[module].start,
    onSuccess: (status) => {
      queryClient.setQueryData(recalculationKey(module), status);
      queryClient.invalidateQueries({ queryKey: MODULES[module].refresh });
    },
  });
}
