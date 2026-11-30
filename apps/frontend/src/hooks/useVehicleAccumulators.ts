import { useQuery } from '@tanstack/react-query';
import { getVehicleAccumulators } from '@/lib/api';
import { accumulatorKeys } from '@/lib/queryKeys';

/** A vehicle's odometer and engine hours, with the offsets applied. */
export function useVehicleAccumulators(vehicleId: string) {
  return useQuery({
    queryKey: accumulatorKeys.forVehicle(vehicleId),
    queryFn: () => getVehicleAccumulators(vehicleId),
    staleTime: 60 * 1000,
  });
}
