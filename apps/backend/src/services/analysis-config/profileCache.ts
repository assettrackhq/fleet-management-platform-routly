import type { CacheHelper } from '../../plugins/redis/types.js';

export const PROFILE_SELECT = {
  id: true,
  kind: true,
  scope: true,
  organizationId: true,
  groupId: true,
  vehicleId: true,
  config: true,
  version: true,
} as const;

export type StoredProfile = {
  id: string;
  kind: string;
  scope: string;
  organizationId: string | null;
  groupId: string | null;
  vehicleId: string | null;
  config: unknown;
  version: number;
};

export interface OrganizationProfiles {
  rows: StoredProfile[];
  groups: Array<{ id: string; parentId: string | null }>;
}

export const PROFILES_TTL_SECONDS = 60;
export const SYSTEM_PROFILES_KEY = 'profiles:system';
export const profilesKey = (organizationId: string) => `profiles:${organizationId}`;

/**
 * Forget what ingest cached about an organisation's profiles and groups.
 * Called by whatever writes either; the entry would also expire on its own.
 */
export async function invalidateProfiles(
  cache: CacheHelper | undefined,
  organizationId: string | null
): Promise<void> {
  if (!cache) return;
  await Promise.all([
    cache.delete(SYSTEM_PROFILES_KEY),
    ...(organizationId ? [cache.delete(profilesKey(organizationId))] : []),
  ]);
}
