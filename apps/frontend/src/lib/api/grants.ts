import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';

/**
 * RBAC grants API client.
 *
 * Manages per-user resource access. A USER with NO grants has full org access;
 * any grant restricts the user to only the granted vehicles/groups. All
 * endpoints are MANAGER-scoped and org-isolated on the backend.
 */

export type UserGrantsResponse =
  paths['/v1/admin/grants/{userId}']['get']['responses'][200]['content']['application/json'];

/** Fetch a user's vehicle + group grants. */
export function getUserGrants(userId: string): Promise<UserGrantsResponse> {
  return request(sdk.GET('/v1/admin/grants/{userId}', { params: { path: { userId } } }));
}

/** Grant a vehicle to a user. */
export function grantVehicle(userId: string, vehicleId: string): Promise<void> {
  return requestEmpty(sdk.POST('/v1/admin/grants/vehicles', { body: { userId, vehicleId } }));
}

/** Revoke a vehicle grant from a user. */
export function revokeVehicle(userId: string, vehicleId: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/admin/grants/vehicles', { body: { userId, vehicleId } }));
}

/** Grant a group to a user. */
export function grantGroup(userId: string, groupId: string): Promise<void> {
  return requestEmpty(sdk.POST('/v1/admin/grants/groups', { body: { userId, groupId } }));
}

/** Revoke a group grant from a user. */
export function revokeGroup(userId: string, groupId: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/admin/grants/groups', { body: { userId, groupId } }));
}
