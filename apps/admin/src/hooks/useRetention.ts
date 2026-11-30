import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sdk, slowFetch } from '@/lib/api';
import type { Retention } from '@/lib/types';

/**
 * What the system keeps and for how long — a question a customer is entitled to
 * ask and the product answered nowhere.
 */

export function useRetention() {
  return useQuery({
    queryKey: ['retention'],
    queryFn: (): Promise<Retention> => request(sdk.GET('/v1/admin/retention')),
    staleTime: 5 * 60 * 1000,
  });
}

export function usePrune() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (): Promise<
      paths['/v1/admin/retention/prune']['post']['responses'][200]['content']['application/json']
    > => request(sdk.POST('/v1/admin/retention/prune', { fetch: slowFetch })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['retention'] }),
  });
}
