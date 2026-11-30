import type { FastifyInstance } from 'fastify';
import { remembered } from '../../ingest/configCache.js';
import type { DriverSpan } from './drivers.js';
import { GPS_HARSH_STATE_KEY, type GpsHarshState } from './gpsHarshState.js';
import type { PartitionedState } from './partitions.js';
import type { GeofenceShape } from './selectors.js';
import type { VehicleMessages } from './types.js';

/**
 * Batch data loading for one engine pass.
 *
 * Everything here is one query per batch rather than one per vehicle: a
 * webhook carries a few dozen vehicles, and per-vehicle lookups would be a
 * few dozen round trips on every message. Pure reads — the writes stay in
 * the engine, after the states.
 */
export async function loadStates(
  fastify: FastifyInstance,
  slugs: string[],
  vehicleIds: string[]
): Promise<{
  states: Map<string, Map<string, PartitionedState>>;
  gps: Map<string, GpsHarshState>;
}> {
  // The GPS fallback's memory rides along in the same MGET.
  const byDevice = await fastify.stateManager.getStatesBatch<PartitionedState | GpsHarshState>(
    [...slugs.map((slug) => `interval:${slug}`), GPS_HARSH_STATE_KEY],
    vehicleIds
  );

  // Keyed by device first, then by calculator — the shape `getStatesBatch`
  // returns and the existing pipeline reads. Reading it the other way round
  // silently found nothing, so every batch started from a clean state and an
  // interval spanning two of them was lost entirely.
  const states = new Map<string, Map<string, PartitionedState>>();
  const gps = new Map<string, GpsHarshState>();
  for (const vehicleId of vehicleIds) {
    const forVehicle = byDevice.get(String(vehicleId));
    const perCalculator = new Map<string, PartitionedState>();
    for (const slug of slugs) {
      perCalculator.set(slug, (forVehicle?.get(`interval:${slug}`) ?? {}) as PartitionedState);
    }
    states.set(vehicleId, perCalculator);
    const remembered = forVehicle?.get(GPS_HARSH_STATE_KEY);
    if (remembered) gps.set(vehicleId, remembered as GpsHarshState);
  }
  return { states, gps };
}

/**
 * Who was driving each vehicle, as intervals, for the span of this batch.
 *
 * An interval without a driver is a trip nobody can be held to and an expense
 * nobody can be billed for — `Activity.driverId` carries both, and the events
 * path has always filled it in. One query for the whole batch: a webhook
 * carries a few dozen vehicles and a per-vehicle lookup would be a few dozen
 * round trips on every message.
 */
export async function loadAssignments(
  fastify: FastifyInstance,
  batch: VehicleMessages[]
): Promise<Map<string, DriverSpan[]>> {
  const vehicleIds = batch.map((entry) => entry.vehicleId);
  const timestamps = batch.flatMap((entry) => entry.messages.map((m) => m.timestamp.getTime()));
  if (timestamps.length === 0) return new Map();

  const earliest = new Date(Math.min(...timestamps));

  const rows = await fastify.prisma.driverAssignment.findMany({
    where: {
      vehicleId: { in: vehicleIds },
      // Overlapping the batch, not contained by it: the assignment that
      // covers a trip almost always began before the messages describing it.
      OR: [{ endedAt: null }, { endedAt: { gte: earliest } }],
    },
    select: { vehicleId: true, driverId: true, beganAt: true, endedAt: true },
    orderBy: { beganAt: 'desc' },
  });

  const byVehicle = new Map<string, DriverSpan[]>();
  for (const row of rows) {
    const list = byVehicle.get(row.vehicleId) ?? [];
    list.push(row);
    byVehicle.set(row.vehicleId, list);
  }
  return byVehicle;
}

/** Each organisation's active geofences: cached, so none of them is a query once warm. */
export async function loadGeofences(
  fastify: FastifyInstance,
  batch: VehicleMessages[]
): Promise<Map<string, GeofenceShape[]>> {
  const organizationIds = [...new Set(batch.map((entry) => entry.organizationId))];
  const loaded = await Promise.all(
    organizationIds.map(
      async (organizationId) =>
        [
          organizationId,
          await remembered(fastify.cache, 'geofences', organizationId, () =>
            fastify.prisma.geofence.findMany({
              where: { organizationId, isActive: true },
              select: {
                id: true,
                organizationId: true,
                type: true,
                geometry: true,
                centerLat: true,
                centerLon: true,
                radius: true,
              },
            })
          ),
        ] as const
    )
  );
  return new Map(
    loaded.filter(([, rows]) => rows.length > 0).map(([id, rows]) => [id, rows as GeofenceShape[]])
  );
}
