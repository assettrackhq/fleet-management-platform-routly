import type { paths } from '@routly/sdk';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { request, requestEmpty, sdk } from '@/lib/api';
import type { UserRole } from '@/lib/types';

/**
 * Administering an account, as opposed to listing one.
 *
 * The list has always been read-only here, so a role was changed by calling the
 * API by hand. Every one of these invalidates the list, because the change
 * shows up in the row the administrator is looking at.
 */

type CreateUser = paths['/v1/admin/users']['post']['requestBody']['content']['application/json'];

type UpdatedUser =
  paths['/v1/admin/users/{id}']['patch']['responses'][200]['content']['application/json'];

type CreatedUser =
  paths['/v1/admin/users']['post']['responses'][201]['content']['application/json'];

type RevokedSessions =
  paths['/v1/admin/users/{id}/revoke-sessions']['post']['responses'][200]['content']['application/json'];

function useInvalidateUsers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['users'] });
}

export function useCreateUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: (input: CreateUser): Promise<CreatedUser> =>
      request(sdk.POST('/v1/admin/users', { body: input })),
    onSuccess: invalidate,
  });
}

export function useUpdateUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: {
      id: string;
      role?: UserRole;
      isActive?: boolean;
      name?: string;
      email?: string;
    }): Promise<UpdatedUser> =>
      request(sdk.PATCH('/v1/admin/users/{id}', { params: { path: { id } }, body: input })),
    onSuccess: invalidate,
  });
}

/** Deactivates the account and closes every session it holds. */
export function useDeactivateUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: (id: string) =>
      requestEmpty(sdk.DELETE('/v1/admin/users/{id}', { params: { path: { id } } })),
    onSuccess: invalidate,
  });
}

/** Signs the user out everywhere without touching the account itself. */
export function useRevokeSessions() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: (id: string): Promise<RevokedSessions> =>
      request(sdk.POST('/v1/admin/users/{id}/revoke-sessions', { params: { path: { id } } })),
    onSuccess: invalidate,
  });
}
