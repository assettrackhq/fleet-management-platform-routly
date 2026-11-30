import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';
import type { FleetHealth } from '@/lib/types';

/**
 * Whether the data is actually arriving, as opposed to what the fleet list says
 * exists. Every fact here would otherwise require an SSH session and four
 * queries.
 */

export function useFleetHealth(days = 7) {
  return useQuery({
    queryKey: ['fleet-health', days],
    queryFn: (): Promise<FleetHealth> =>
      request(sdk.GET('/v1/admin/fleet-health', { params: { query: { days } } })),
    // Freshness is the point of the screen, so it goes stale quickly.
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
}

export function useClaimDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      ident: string
    ): Promise<
      paths['/v1/admin/fleet-health/claim']['post']['responses'][201]['content']['application/json']
    > => request(sdk.POST('/v1/admin/fleet-health/claim', { body: { ident } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fleet-health'] }),
  });
}
