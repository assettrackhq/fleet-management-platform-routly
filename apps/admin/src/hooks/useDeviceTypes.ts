import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';

export type DeviceType =
  paths['/v1/device-types']['get']['responses'][200]['content']['application/json']['data'][number];
export type PropertyDef = DeviceType['propertySchema'][number];
type CreateBody = paths['/v1/device-types']['post']['requestBody']['content']['application/json'];
type UpdateBody =
  paths['/v1/device-types/{id}']['patch']['requestBody']['content']['application/json'];

const KEY = ['device-types'] as const;

/** The device type catalogue every organization's devices are typed from. */
export function useDeviceTypes() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await request(sdk.GET('/v1/device-types'))).data,
  });
}

export function useCreateDeviceType() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateBody) => request(sdk.POST('/v1/device-types', { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateDeviceType() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateBody }) =>
      request(sdk.PATCH('/v1/device-types/{id}', { params: { path: { id } }, body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
