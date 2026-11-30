import type { PrismaClient } from '@prisma/client';
import { parseDisplayConfig, resolveStateMode, type StateMode } from '@routly/shared';
import type { AlertsProfile } from '../analysis-config/defaults.js';
import { fetchMergedConfigsBatch } from './eventConfigBatch.js';
import type { EventTypeWithConfig, MergedEventConfig } from './eventConfigTypes.js';

// The shapes live in eventConfigTypes.ts; re-exported here so existing
// importers (`ConfigLoader`, the webhook batch) keep working unchanged.
export type { EventTypeWithConfig, MergedEventConfig };

export class EventConfigService {
  private prisma: PrismaClient;
  private cache: Map<string, EventTypeWithConfig> = new Map();
  private cacheTimestamp: number = 0;
  private cacheTTL: number = 60000; // 1 minute
  private loadingPromise: Promise<void> | null = null; // Prevents cache stampede
  /** Bumped by every invalidation; a load that started before one is stale. */
  private generation = 0;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /** Check if cache is stale and needs refresh */
  private isCacheStale(): boolean {
    return Date.now() - this.cacheTimestamp > this.cacheTTL;
  }

  /**
   * Ensure cache is fresh, refresh if stale
   * Uses single-flight pattern to prevent cache stampede
   */
  private async ensureFreshCache(): Promise<void> {
    if (this.cache.size === 0 || this.isCacheStale()) {
      // Single-flight: if already loading, wait for existing load
      if (this.loadingPromise) {
        await this.loadingPromise;
        return;
      }

      // Start new load and track the promise. An invalidation drops it, so
      // only clear the slot if it still holds this load.
      const loading = this.loadConfigs().finally(() => {
        if (this.loadingPromise === loading) this.loadingPromise = null;
      });
      this.loadingPromise = loading;

      await loading;
    }
  }

  /**
   * Load all active event types into cache
   */
  async loadConfigs(): Promise<void> {
    const generation = this.generation;
    try {
      const eventTypes = await this.prisma.eventTypeConfig.findMany({
        where: { isActive: true },
      });

      this.cache.clear();

      for (const eventType of eventTypes) {
        const config: EventTypeWithConfig = {
          id: eventType.id,
          slug: eventType.slug,
          name: eventType.name,
          organizationId: eventType.organizationId,
          domain: eventType.domain,
          triggerType: eventType.triggerType,
          triggerConfig: eventType.triggerConfig as Record<string, unknown>,
          outputConfig: eventType.outputConfig as Record<string, unknown>,
          severity: eventType.severity,
          isActive: eventType.isActive,
          isSystem: eventType.isSystem,
          stateMode: resolveStateMode(
            eventType.triggerType,
            eventType.stateMode as StateMode | null
          ),
          display: parseDisplayConfig(eventType.displayConfig),
        };

        this.cache.set(eventType.slug, config);
      }

      // Rows read before an invalidation may predate the write behind it:
      // keep them for this read, but leave the cache stale so the next reloads.
      this.cacheTimestamp = generation === this.generation ? Date.now() : 0;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Failed to load event configs: ${message}`, { cause: error });
    }
  }

  /** Get event type by slug */
  async getEventType(slug: string): Promise<EventTypeWithConfig | null> {
    await this.ensureFreshCache();
    return this.cache.get(slug) ?? null;
  }

  /** Get all event types */
  async getAllEventTypes(): Promise<EventTypeWithConfig[]> {
    await this.ensureFreshCache();
    return Array.from(this.cache.values());
  }

  /** Get all merged configs for a vehicle */
  async getAllMergedConfigsForVehicle(
    vehicleId: string,
    alerts?: AlertsProfile
  ): Promise<MergedEventConfig[]> {
    const alertLayers = alerts ? new Map([[vehicleId, alerts]]) : undefined;
    const byVehicle = await this.getAllMergedConfigsForVehicles([vehicleId], alertLayers);
    return byVehicle.get(vehicleId) ?? [];
  }

  /**
   * The configs that apply to each vehicle, for a whole batch in one query
   * (kills the webhook N+1).
   */
  async getAllMergedConfigsForVehicles(
    vehicleIds: string[],
    /** Per-vehicle fleet-level alert overrides, resolved by AnalysisProfileService. */
    alertLayers?: Map<string, AlertsProfile>
  ): Promise<Map<string, MergedEventConfig[]>> {
    await this.ensureFreshCache();
    return fetchMergedConfigsBatch(this.prisma, this.cache, vehicleIds, alertLayers);
  }

  /**
   * Invalidate cache - forces reload on next access. Called on every event-type
   * write, here and on every other instance (see `eventConfigInvalidation.ts`).
   */
  invalidateCache(): void {
    this.generation += 1;
    this.cache.clear();
    this.cacheTimestamp = 0;
    this.loadingPromise = null;
  }
}
