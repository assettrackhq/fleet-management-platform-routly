import type { PrismaClient } from '@prisma/client';

/**
 * Tiny in-process cache of "does this org have ANY enabled subscriptions?".
 *
 * The dispatch hook runs on EVERY persisted telemetry batch; most orgs have
 * zero webhook subscriptions, so this short-circuits the whole fan-out (two
 * queries + N×M inserts) with a cheap cached boolean. TTL is short so newly
 * created subscriptions start receiving events promptly even without explicit
 * invalidation; create/update/delete call invalidateOrgSubscriptionCache() so
 * the effect is immediate.
 */
const ORG_SUBS_CACHE_TTL_MS = 60_000;
const orgHasSubsCache = new Map<string, { hasSubs: boolean; expiresAt: number }>();

/** Invalidate the cached "has enabled subscriptions" flag for an org. */
export function invalidateOrgSubscriptionCache(organizationId: string): void {
  orgHasSubsCache.delete(organizationId);
}

/**
 * Return the orgs (from `candidateOrgIds`) that may have enabled subscriptions,
 * using the per-org cache. Orgs with a fresh `false` entry are skipped without
 * a query; only orgs that are unknown/expired are probed (one grouped query).
 */
export async function orgsWithPossibleSubscriptions(
  prisma: Pick<PrismaClient, 'webhookSubscription'>,
  candidateOrgIds: string[]
): Promise<string[]> {
  const now = Date.now();
  const known: string[] = [];
  const toProbe: string[] = [];

  for (const orgId of candidateOrgIds) {
    const cached = orgHasSubsCache.get(orgId);
    if (cached && cached.expiresAt > now) {
      if (cached.hasSubs) known.push(orgId);
    } else {
      toProbe.push(orgId);
    }
  }

  if (toProbe.length > 0) {
    const grouped = await prisma.webhookSubscription.groupBy({
      by: ['organizationId'],
      where: { organizationId: { in: toProbe }, isEnabled: true },
      _count: { _all: true },
    });
    const withSubs = new Set(grouped.map((g) => g.organizationId));
    const expiresAt = now + ORG_SUBS_CACHE_TTL_MS;
    for (const orgId of toProbe) {
      const hasSubs = withSubs.has(orgId);
      orgHasSubsCache.set(orgId, { hasSubs, expiresAt });
      if (hasSubs) known.push(orgId);
    }
  }

  return known;
}
