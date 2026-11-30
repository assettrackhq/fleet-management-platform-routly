import type { PrismaClient } from '@prisma/client';
import type { AlertsProfile } from '../analysis-config/defaults.js';
import { mergeEventConfig } from './eventConfigMerge.js';
import type { EventTypeWithConfig, MergedEventConfig } from './eventConfigTypes.js';

/**
 * The configs that apply to each vehicle: every system type, plus the custom
 * types of the vehicle's own organisation. One query for the whole batch of
 * vehicles instead of one per vehicle (kills the webhook N+1).
 */
export async function fetchMergedConfigsBatch(
  prisma: PrismaClient,
  cache: ReadonlyMap<string, EventTypeWithConfig>,
  vehicleIds: string[],
  /** Per-vehicle fleet-level alert overrides, resolved by AnalysisProfileService. */
  alertLayers?: Map<string, AlertsProfile>
): Promise<Map<string, MergedEventConfig[]>> {
  const result = new Map<string, MergedEventConfig[]>();
  const uniqueIds = [...new Set(vehicleIds)];
  if (uniqueIds.length === 0) return result;

  try {
    const vehicles = await prisma.vehicle.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true, organizationId: true },
    });
    const organizationOf = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.organizationId]));

    for (const vehicleId of uniqueIds) {
      const organizationId = organizationOf.get(vehicleId);
      const alerts = alertLayers?.get(vehicleId);
      const mergedConfigs: MergedEventConfig[] = [];

      for (const baseConfig of cache.values()) {
        if (baseConfig.organizationId !== null && baseConfig.organizationId !== organizationId) {
          continue;
        }
        mergedConfigs.push(mergeEventConfig(baseConfig, alerts?.[baseConfig.slug]));
      }

      result.set(vehicleId, mergedConfigs);
    }

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Failed to get merged configs for vehicles: ${message}`, { cause: error });
  }
}
