import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, requestEmpty, sdk, slowFetch } from '@/lib/api';
import type { CredentialTestResult, PartnerChannel, PartnerDetail, SyncResult } from '@/lib/types';

/**
 * The partner chain. The list comes back flat with a `parentId` on every row —
 * the tree is built in `PartnerTree`, because a nested response would have to
 * pick a depth and the chain's depth is a commercial decision.
 */

type PartnerInput =
  paths['/v1/admin/partners']['post']['requestBody']['content']['application/json'];

type StoredCredential =
  paths['/v1/admin/partners/{id}/credential']['put']['responses'][200]['content']['application/json'];

type CredentialInput =
  paths['/v1/admin/partners/{id}/credential']['put']['requestBody']['content']['application/json'];

export function usePartners() {
  return useQuery({
    queryKey: ['partners'],
    queryFn: () => request(sdk.GET('/v1/admin/partners')),
  });
}

export function usePartner(id: string) {
  return useQuery({
    queryKey: ['partners', id],
    queryFn: (): Promise<PartnerDetail> =>
      request(sdk.GET('/v1/admin/partners/{id}', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

export function usePartnerChannels(id: string) {
  return useQuery({
    queryKey: ['partners', id, 'channels'],
    queryFn: (): Promise<{ data: PartnerChannel[] }> =>
      request(sdk.GET('/v1/admin/partners/{id}/channels', { params: { path: { id } } })),
    enabled: Boolean(id),
  });
}

/** Everything a partner write touches, invalidated in one place. */
function usePartnerInvalidation(id?: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['partners'] });
    if (id) queryClient.invalidateQueries({ queryKey: ['partners', id] });
  };
}

export function useCreatePartner() {
  const invalidate = usePartnerInvalidation();

  return useMutation({
    // The 201 answers the created row without the detail's `credential` and
    // `stats`, so this returns the SDK shape rather than `Partner`.
    mutationFn: (
      data: PartnerInput
    ): Promise<
      paths['/v1/admin/partners']['post']['responses'][201]['content']['application/json']
    > => request(sdk.POST('/v1/admin/partners', { body: data })),
    onSuccess: invalidate,
  });
}

export function useSetCredential(id: string) {
  const invalidate = usePartnerInvalidation(id);

  return useMutation({
    mutationFn: (token: string): Promise<StoredCredential> =>
      request(
        sdk.PUT('/v1/admin/partners/{id}/credential', {
          params: { path: { id } },
          body: { token } as CredentialInput,
        })
      ),
    onSuccess: invalidate,
  });
}

export function useRemoveCredential(id: string) {
  const invalidate = usePartnerInvalidation(id);

  return useMutation({
    mutationFn: () =>
      requestEmpty(sdk.DELETE('/v1/admin/partners/{id}/credential', { params: { path: { id } } })),
    onSuccess: invalidate,
  });
}

export function useTestCredential(id: string) {
  const invalidate = usePartnerInvalidation(id);

  return useMutation({
    mutationFn: (): Promise<CredentialTestResult> =>
      request(sdk.POST('/v1/admin/partners/{id}/credential/test', { params: { path: { id } } })),
    onSuccess: invalidate,
  });
}

/** Pulls channels and devices from the provider, then refreshes both lists. */
export function useSyncInventory(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (): Promise<SyncResult> =>
      request(
        sdk.POST('/v1/admin/partners/{id}/sync', { params: { path: { id } }, fetch: slowFetch })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['partners'] });
    },
  });
}
