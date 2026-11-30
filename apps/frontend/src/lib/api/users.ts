import type { paths } from '@routly/sdk';
import type { UserPreferencesResponse } from './types';

export type { UserPreferencesResponse } from './types';

import { request, sdk } from './client';

/**
 * Grant-eligible (USER-role) account in the caller's org, from the
 * manager-scoped GET /v1/admin/grants/users. Used by the Access Control UI so
 * managers don't need the SUPER_ADMIN-only cross-org user list.
 */
export type GrantEligibleUser =
  paths['/v1/admin/grants/users']['get']['responses'][200]['content']['application/json']['users'][number];

export async function getGrantEligibleUsers(): Promise<GrantEligibleUser[]> {
  const res = await request(sdk.GET('/v1/admin/grants/users'));
  return res.users;
}

/**
 * User profile response
 */
export type UserProfileResponse =
  paths['/v1/users/me']['get']['responses'][200]['content']['application/json'];

/**
 * Update user preferences input
 */
export type UpdateUserPreferencesInput =
  paths['/v1/users/me/preferences']['patch']['requestBody']['content']['application/json'];

/**
 * Get current user profile
 */
export function getUserProfile(): Promise<UserProfileResponse> {
  return request(sdk.GET('/v1/users/me'));
}

/**
 * Get user preferences
 */
export async function getUserPreferences(): Promise<UserPreferencesResponse> {
  const res = await request(sdk.GET('/v1/users/me/preferences'));
  return res;
}

/**
 * Update user preferences (partial update)
 */
export async function updateUserPreferences(
  data: UpdateUserPreferencesInput
): Promise<UserPreferencesResponse> {
  const res = await request(sdk.PATCH('/v1/users/me/preferences', { body: data }));
  return res;
}
