import type { PrismaClient } from '@prisma/client';

/** Default TTL for the in-process driver-key resolution cache. */
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CacheEntry {
  /** Resolved driver id, or null when the key is known not to resolve. */
  driverId: string | null;
  expiresAt: number;
}

/**
 * Resolves driver identification keys (iButton / RFID / driver key) extracted
 * from telemetry into Driver ids, scoped per organization.
 *
 * Uses a small in-process cache (TTL) to avoid hammering the database on every
 * telemetry batch. Both hits and misses are cached so that an unknown key does
 * not trigger a query for every message. The cache is invalidated when a driver
 * is created or updated (see invalidate / invalidateOrganization).
 */
export class DriverIdentificationService {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly prisma: PrismaClient,
    private readonly ttlMs: number = DEFAULT_CACHE_TTL_MS
  ) {}

  private cacheKey(organizationId: string, driverKey: string): string {
    return `${organizationId}:${driverKey}`;
  }

  /**
   * Resolve a single (organizationId, driverKey) pair to a driver id.
   * Returns null when no active driver owns the key.
   */
  async resolve(organizationId: string, driverKey: string): Promise<string | null> {
    const resolved = await this.resolveBatch([{ organizationId, driverKey }]);
    return resolved.get(this.cacheKey(organizationId, driverKey)) ?? null;
  }

  /**
   * Bulk-resolve a set of (organizationId, driverKey) pairs.
   *
   * Returns a Map keyed by `${organizationId}:${driverKey}` whose value is the
   * resolved driver id (or null when unresolved). Cache hits avoid the DB; the
   * remaining keys are fetched in a single grouped query per organization.
   */
  async resolveBatch(
    pairs: Array<{ organizationId: string; driverKey: string }>
  ): Promise<Map<string, string | null>> {
    const result = new Map<string, string | null>();
    const now = Date.now();

    // Deduplicate and split cache hits from misses.
    const missesByOrg = new Map<string, Set<string>>();
    for (const { organizationId, driverKey } of pairs) {
      if (!organizationId || !driverKey) continue;
      const key = this.cacheKey(organizationId, driverKey);
      if (result.has(key)) continue;

      const cached = this.cache.get(key);
      if (cached && cached.expiresAt > now) {
        result.set(key, cached.driverId);
        continue;
      }

      let keys = missesByOrg.get(organizationId);
      if (!keys) {
        keys = new Set<string>();
        missesByOrg.set(organizationId, keys);
      }
      keys.add(driverKey);
    }

    // Resolve misses from the database, one grouped query per organization.
    for (const [organizationId, driverKeys] of missesByOrg) {
      const drivers = await this.prisma.driver.findMany({
        where: {
          organizationId,
          archivedAt: null,
          driverKey: { in: Array.from(driverKeys) },
        },
        select: { id: true, driverKey: true },
      });

      const found = new Map<string, string>();
      for (const driver of drivers) {
        if (driver.driverKey) found.set(driver.driverKey, driver.id);
      }

      const expiresAt = Date.now() + this.ttlMs;
      for (const driverKey of driverKeys) {
        const driverId = found.get(driverKey) ?? null;
        const key = this.cacheKey(organizationId, driverKey);
        this.cache.set(key, { driverId, expiresAt });
        result.set(key, driverId);
      }
    }

    return result;
  }

  /** Invalidate the cache for a single driver key in an organization. */
  invalidate(organizationId: string, driverKey: string): void {
    this.cache.delete(this.cacheKey(organizationId, driverKey));
  }

  /**
   * Invalidate every cached entry for an organization. Used after a driver
   * create/update where the affected key may not be known (e.g. a key was
   * changed, freeing the previous key).
   */
  invalidateOrganization(organizationId: string): void {
    const prefix = `${organizationId}:`;
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) this.cache.delete(key);
    }
  }

  /** Clear the entire cache (primarily for tests). */
  clear(): void {
    this.cache.clear();
  }
}

let singleton: DriverIdentificationService | null = null;

/**
 * Lazily-constructed process-wide singleton. The cache must be shared across
 * requests so that webhook batches benefit from prior resolutions, and so that
 * driver create/update routes can invalidate the same cache the webhook reads.
 */
export function getDriverIdentificationService(prisma: PrismaClient): DriverIdentificationService {
  if (!singleton) {
    singleton = new DriverIdentificationService(prisma);
  }
  return singleton;
}

/** Reset the singleton (tests only). */
export function resetDriverIdentificationService(): void {
  singleton = null;
}
