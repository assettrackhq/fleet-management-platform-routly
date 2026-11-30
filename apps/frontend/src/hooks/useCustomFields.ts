import { useQuery, useQueryClient } from '@tanstack/react-query';
import { customFieldsApi } from '@/lib/api/customFields';
import { customFieldKeys } from '@/lib/queryKeys';
import { vehicleKeys } from './useVehicles';

export function useCustomFields() {
  return useQuery({
    queryKey: customFieldKeys.vehicle(),
    queryFn: () => customFieldsApi.list({ entity: 'VEHICLE' }),
    select: (response) => response.data,
  });
}

export function useRefreshCustomFields() {
  const client = useQueryClient();
  return async () => {
    await client.invalidateQueries({ queryKey: customFieldKeys.all });
    await client.invalidateQueries({ queryKey: vehicleKeys.all });
  };
}
