import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';
import type { AssetClass, PoolDevice } from '@/lib/types';

/** The pool, and the two directions a device can move. */

export interface PoolFilters {
  state?: 'free' | 'allocated';
  search?: string;
  organizationId?: string;
}

// NOTE: kept hand-written — `deviceId` travels in the path, the rest in the body.
export interface AllocateInput {
  deviceId: string;
  organizationId: string;
  name: string;
  plateNumber: string;
  assetClass?: AssetClass;
  groupId?: string | null;
}

type AllocationResult =
  paths['/v1/admin/partners/{id}/devices/{deviceId}/allocate']['post']['responses'][201]['content']['application/json'];

type DeallocationResult =
  paths['/v1/admin/partners/{id}/devices/{deviceId}/deallocate']['post']['responses'][200]['content']['application/json'];

type AllocateBody =
  paths['/v1/admin/partners/{id}/devices/{deviceId}/allocate']['post']['requestBody']['content']['application/json'];

export function usePartnerDevices(partnerId: string, filters: PoolFilters = {}) {
  return useQuery({
    queryKey: ['partners', partnerId, 'devices', filters],
    queryFn: (): Promise<{ data: PoolDevice[] }> =>
      request(
        sdk.GET('/v1/admin/partners/{id}/devices', {
          params: {
            path: { id: partnerId },
            query: {
              state: filters.state,
              search: filters.search,
              organizationId: filters.organizationId,
            },
          },
        })
      ),
    enabled: Boolean(partnerId),
  });
}

/** An allocation changes the pool, the partner's counts and the org's fleet. */
function useAllocationInvalidation(partnerId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['partners'] });
    queryClient.invalidateQueries({ queryKey: ['organizations'] });
    queryClient.invalidateQueries({ queryKey: ['partners', partnerId, 'devices'] });
  };
}

export function useAllocateDevice(partnerId: string) {
  const invalidate = useAllocationInvalidation(partnerId);

  return useMutation({
    mutationFn: ({ deviceId, ...body }: AllocateInput): Promise<AllocationResult> =>
      request(
        sdk.POST('/v1/admin/partners/{id}/devices/{deviceId}/allocate', {
          params: { path: { id: partnerId, deviceId } },
          body: body as AllocateBody,
        })
      ),
    onSuccess: invalidate,
  });
}

export function useDeallocateDevice(partnerId: string) {
  const invalidate = useAllocationInvalidation(partnerId);

  return useMutation({
    mutationFn: (deviceId: string): Promise<DeallocationResult> =>
      request(
        sdk.POST('/v1/admin/partners/{id}/devices/{deviceId}/deallocate', {
          params: { path: { id: partnerId, deviceId } },
        })
      ),
    onSuccess: invalidate,
  });
}
