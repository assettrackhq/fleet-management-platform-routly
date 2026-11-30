import type { PrismaClient } from '@prisma/client';
import type { GeofenceData } from 'fleet-telematics-analytics';

const GEOFENCE_SELECT = {
  id: true,
  name: true,
  type: true,
  geometry: true,
  centerLat: true,
  centerLon: true,
  radius: true,
  category: true,
  speedLimit: true,
  alertOnEnter: true,
  alertOnExit: true,
  alertMinDwell: true,
  alertMaxDwell: true,
  activeStartTime: true,
  activeEndTime: true,
  activeDays: true,
  applyToAll: true,
} as const;

function toGeofenceData(g: { type: string } & Record<string, unknown>): GeofenceData {
  return { ...(g as object), type: g.type as 'POLYGON' | 'CIRCLE' } as GeofenceData;
}

/**
 * GeofenceConfigLoader
 *
 * Loads geofence configurations for vehicles and injects them into calculator states.
 * Separate from ConfigLoader since geofences have their own data model.
 */
export class GeofenceConfigLoader {
  private prisma: PrismaClient;
  private cache: Map<string, { data: GeofenceData[]; expiry: number }> = new Map();
  private cacheTTL = 60000; // 1 minute cache

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Load geofences applicable to a vehicle
   */
  async loadGeofencesForVehicle(vehicleId: string): Promise<GeofenceData[]> {
    const cacheKey = `vehicle:${vehicleId}`;
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiry > Date.now()) {
      return cached.data;
    }

    // Tenant scope: applyToAll geofences only apply within the vehicle's own org.
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { organizationId: true },
    });
    const organizationId = vehicle?.organizationId;

    const geofences = await this.prisma.geofence.findMany({
      where: {
        isActive: true,
        OR: [
          ...(organizationId ? [{ applyToAll: true, organizationId }] : []),
          { vehicleLinks: { some: { vehicleId } } },
        ],
      },
      select: GEOFENCE_SELECT,
    });

    const data: GeofenceData[] = geofences.map(toGeofenceData);

    this.cache.set(cacheKey, { data, expiry: Date.now() + this.cacheTTL });
    return data;
  }

  /**
   * Load geofences for multiple vehicles (batch)
   * More efficient for batch processing
   */
  async loadGeofencesForVehicles(vehicleIds: string[]): Promise<Map<string, GeofenceData[]>> {
    const result = new Map<string, GeofenceData[]>();
    const uncached: string[] = [];

    // Check cache first
    for (const vehicleId of vehicleIds) {
      const cacheKey = `vehicle:${vehicleId}`;
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiry > Date.now()) {
        result.set(vehicleId, cached.data);
      } else {
        uncached.push(vehicleId);
      }
    }

    if (uncached.length === 0) {
      return result;
    }

    // Resolve each uncached vehicle's organization so applyToAll geofences only
    // apply within the same tenant (prevents cross-org geofence events).
    const vehicles = await this.prisma.vehicle.findMany({
      where: { id: { in: uncached } },
      select: { id: true, organizationId: true },
    });
    const orgByVehicle = new Map(vehicles.map((v) => [v.id, v.organizationId]));

    const orgIds = [...new Set([...orgByVehicle.values()].filter((o): o is string => !!o))];
    if (orgIds.length === 0) {
      // No resolvable orgs → nothing to load; cache empties to avoid re-querying.
      for (const vehicleId of uncached) {
        result.set(vehicleId, []);
        this.cache.set(`vehicle:${vehicleId}`, { data: [], expiry: Date.now() + this.cacheTTL });
      }
      return result;
    }

    // Bulk-load active geofences for ONLY the relevant orgs (not every tenant).
    const allGeofences = await this.prisma.geofence.findMany({
      where: { isActive: true, organizationId: { in: orgIds } },
      select: {
        ...GEOFENCE_SELECT,
        organizationId: true,
        vehicleLinks: { select: { vehicleId: true } },
      },
    });

    // Index once: applyToAll geofences per org, and explicitly-assigned per vehicle.
    const applyToAllByOrg = new Map<string, GeofenceData[]>();
    const assignedByVehicle = new Map<string, GeofenceData[]>();
    for (const g of allGeofences) {
      const data = toGeofenceData(g);
      if (g.applyToAll && g.organizationId) {
        const arr = applyToAllByOrg.get(g.organizationId) ?? [];
        arr.push(data);
        applyToAllByOrg.set(g.organizationId, arr);
      }
      for (const link of g.vehicleLinks) {
        const arr = assignedByVehicle.get(link.vehicleId) ?? [];
        arr.push(data);
        assignedByVehicle.set(link.vehicleId, arr);
      }
    }

    // Assemble each vehicle's set (dedupe by id; applyToAll scoped to own org).
    for (const vehicleId of uncached) {
      const orgId = orgByVehicle.get(vehicleId);
      const byId = new Map<string, GeofenceData>();
      if (orgId) {
        for (const g of applyToAllByOrg.get(orgId) ?? []) byId.set(g.id, g);
      }
      for (const g of assignedByVehicle.get(vehicleId) ?? []) byId.set(g.id, g);
      const vehicleGeofences = [...byId.values()];
      result.set(vehicleId, vehicleGeofences);
      this.cache.set(`vehicle:${vehicleId}`, {
        data: vehicleGeofences,
        expiry: Date.now() + this.cacheTTL,
      });
    }

    return result;
  }

  /**
   * Inject geofence config into calculator state
   */
  injectGeofencesIntoState(
    state: Record<string, unknown>,
    geofences: GeofenceData[]
  ): Record<string, unknown> {
    return {
      ...state,
      geofences,
    };
  }

  /**
   * Clear cache (call when geofences are modified)
   */
  clearCache(): void {
    this.cache.clear();
  }
}
