import type { FastifyInstance } from 'fastify';
import type { z } from 'zod';
import { assembleLiveRows, LIVE_VEHICLE_SELECT, loadLiveContext } from './liveRows.js';
import { liveVehicleSchema } from './liveSchemas.js';

/** One live item, exactly as `GET /v1/fleet/live` shapes it. */
export type LiveStreamVehicle = z.infer<typeof liveVehicleSchema>;

/**
 * The same rows `/v1/fleet/live` answers, for named vehicles — built by the
 * same `assembleLiveRows`, so the two cannot drift apart.
 *
 * The visibility rules are applied by the caller (see `canDeliver`) before
 * anything is sent. An empty id list answers without touching the database.
 */
export async function getLiveRowsByIds(
  fastify: FastifyInstance,
  organizationId: string,
  vehicleIds: string[]
): Promise<Map<string, LiveStreamVehicle>> {
  const rows = new Map<string, LiveStreamVehicle>();
  const distinct = [...new Set(vehicleIds)];
  if (distinct.length === 0) return rows;

  const [context, vehicles] = await Promise.all([
    loadLiveContext(fastify, organizationId),
    fastify.prisma.vehicle.findMany({
      where: { organizationId, archivedAt: null, id: { in: distinct } },
      select: LIVE_VEHICLE_SELECT,
      orderBy: { name: 'asc' },
    }),
  ]);
  const assembled = await assembleLiveRows(fastify, organizationId, vehicles, context);

  for (const row of assembled.rows) {
    // Parsed, not cast: this is the contract the socket promises (the same
    // schema `/v1/fleet/live` answers), and a cast would keep a drift silent.
    rows.set(row.id, liveVehicleSchema.parse(row));
  }
  return rows;
}
