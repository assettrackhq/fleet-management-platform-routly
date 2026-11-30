import type { CacheHelper } from '../../plugins/redis/types.js';

/**
 * What ingest reads about an organisation on every batch and an operator
 * changes a few times a month: its geofences, its alert rules, and the people
 * its notifications go to. Cached per organisation for a minute, and cleared
 * by the code that writes them, so the minute is only the ceiling for a write
 * that bypasses it (an invited user, say).
 */
export type IngestConfig = 'geofences' | 'event-actions' | 'notify-users';

const TTL_SECONDS = 60;

const keyOf = (name: IngestConfig, organizationId: string) => `ingest:${name}:${organizationId}`;

export function remembered<T>(
  cache: CacheHelper | undefined,
  name: IngestConfig,
  organizationId: string,
  load: () => Promise<T>
): Promise<T> {
  return cache ? cache.getOrSet(keyOf(name, organizationId), load, TTL_SECONDS) : load();
}

export async function forgetConfig(
  cache: CacheHelper | undefined,
  organizationId: string,
  ...names: IngestConfig[]
): Promise<void> {
  if (!cache) return;
  await Promise.all(names.map((name) => cache.delete(keyOf(name, organizationId))));
}
