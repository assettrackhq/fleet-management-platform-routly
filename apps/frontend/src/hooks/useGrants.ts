import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getGrantEligibleUsers,
  getUserGrants,
  grantGroup,
  grantVehicle,
  revokeGroup,
  revokeVehicle,
} from '@/lib/api';
import { STALE_MEDIUM_MS, STALE_SHORT_MS } from '@/lib/constants';

const grantKeys = {
  all: ['grants'] as const,
  user: (userId: string) => [...grantKeys.all, 'user', userId] as const,
};

const adminUserKeys = {
  all: ['grant-eligible-users'] as const,
};

/**
 * List grant-eligible (USER-role) org accounts for the picker. Uses the
 * manager-scoped GET /v1/admin/grants/users (org-scoped), so MANAGERs — not just
 * SUPER_ADMINs — can populate the picker. Search is applied client-side.
 */
export function useAdminUsers() {
  return useQuery({
    queryKey: adminUserKeys.all,
    queryFn: () => getGrantEligibleUsers(),
    staleTime: STALE_MEDIUM_MS,
  });
}

/** A single user's vehicle + group grants. */
export function useUserGrants(userId: string | undefined) {
  return useQuery({
    queryKey: grantKeys.user(userId ?? 'none'),
    queryFn: () => getUserGrants(userId as string),
    enabled: !!userId,
    staleTime: STALE_SHORT_MS,
  });
}

type VehicleArgs = { userId: string; vehicleId: string };
type GroupArgs = { userId: string; groupId: string };

export function useGrantVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, vehicleId }: VehicleArgs) => grantVehicle(userId, vehicleId),
    onSuccess: (_, { userId }) =>
      queryClient.invalidateQueries({ queryKey: grantKeys.user(userId) }),
  });
}

export function useRevokeVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, vehicleId }: VehicleArgs) => revokeVehicle(userId, vehicleId),
    onSuccess: (_, { userId }) =>
      queryClient.invalidateQueries({ queryKey: grantKeys.user(userId) }),
  });
}

export function useGrantGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, groupId }: GroupArgs) => grantGroup(userId, groupId),
    onSuccess: (_, { userId }) =>
      queryClient.invalidateQueries({ queryKey: grantKeys.user(userId) }),
  });
}

export function useRevokeGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, groupId }: GroupArgs) => revokeGroup(userId, groupId),
    onSuccess: (_, { userId }) =>
      queryClient.invalidateQueries({ queryKey: grantKeys.user(userId) }),
  });
}
