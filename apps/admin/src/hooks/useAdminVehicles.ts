import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';
import type { AdminVehicle, OrganizationFleet } from '@/lib/types';

/**
 * Units as the console sees them. `/v1/vehicles` is scoped to the caller's own
 * organisation, which a SUPER_ADMIN onboarding a customer does not belong to,
 * so these go through `/v1/admin`.
 */

export type VehicleInput =
  paths['/v1/admin/organizations/{id}/vehicles']['post']['requestBody']['content']['application/json'];

export function useOrganizationFleet(organizationId: string) {
  return useQuery({
    queryKey: ['organizations', organizationId, 'vehicles'],
    // Cast: the screens read the hand-written `AdminVehicle` (see lib/types).
    queryFn: () =>
      request(
        sdk.GET('/v1/admin/organizations/{id}/vehicles', {
          params: { path: { id: organizationId } },
        })
      ) as unknown as Promise<OrganizationFleet>,
    enabled: Boolean(organizationId),
  });
}

function useFleetInvalidation(organizationId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['organizations', organizationId, 'vehicles'] });
    queryClient.invalidateQueries({ queryKey: ['partners'] });
  };
}

export function useCreateVehicle(organizationId: string) {
  const invalidate = useFleetInvalidation(organizationId);

  return useMutation({
    mutationFn: (data: VehicleInput) =>
      request(
        sdk.POST('/v1/admin/organizations/{id}/vehicles', {
          params: { path: { id: organizationId } },
          body: data,
        })
      ) as unknown as Promise<AdminVehicle>,
    onSuccess: invalidate,
  });
}

export function useUpdateVehicle(organizationId: string) {
  const invalidate = useFleetInvalidation(organizationId);

  return useMutation({
    mutationFn: ({ id, ...data }: VehicleInput & { id: string }) =>
      request(
        sdk.PATCH('/v1/admin/vehicles/{id}', { params: { path: { id } }, body: data })
      ) as unknown as Promise<AdminVehicle>,
    onSuccess: invalidate,
  });
}
