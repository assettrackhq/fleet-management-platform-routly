import type { FastifyInstance } from 'fastify';

/**
 * The cached fleet list.
 *
 * `GET /v1/vehicles` is the most-requested endpoint in the product — every open
 * fleet screen asks for it every 30 seconds, and an organisation's users are
 * all looking at the same fleet. Serving a page from cache for a few seconds
 * collapses those identical requests into one; without it, twenty concurrent
 * readers each paid for their own pair of ClickHouse scans.
 *
 * Anything that edits a vehicle drops the organisation's pages, so a rename is
 * visible on the next load rather than up to `FLEET_LIST_CACHE_TTL` later.
 */

export const FLEET_LIST_CACHE_PREFIX = 'vehicles:list:v2';

/** Ten seconds, against a screen that polls every thirty. */
export const FLEET_LIST_CACHE_TTL = 10;

export async function invalidateFleetListCache(
  fastify: FastifyInstance,
  organizationId?: string
): Promise<void> {
  const scope = organizationId ? `${organizationId}:` : '';
  await fastify.cache.invalidatePattern(`${FLEET_LIST_CACHE_PREFIX}:${scope}*`);
}
