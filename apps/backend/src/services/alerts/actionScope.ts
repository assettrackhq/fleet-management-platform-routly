import type { FastifyInstance } from 'fastify';
import { badRequest } from '../../utils/httpErrors.js';

/**
 * An action can only name things its own organisation owns.
 *
 * Without this, a valid cuid from another tenant would be stored and quietly
 * scope the action to nothing — or, for a geofence, be looked up and matched
 * against on the ingestion path.
 */
export async function assertScopeBelongsToOrg(
  fastify: FastifyInstance,
  organizationId: string,
  data: { vehicleIds?: string[]; groupIds?: string[]; geofenceIds?: string[] }
): Promise<void> {
  const checks: Array<[string, string[], () => Promise<number>]> = [
    [
      'vehicles',
      data.vehicleIds ?? [],
      () =>
        fastify.prisma.vehicle.count({
          where: { id: { in: data.vehicleIds ?? [] }, organizationId },
        }),
    ],
    [
      'groups',
      data.groupIds ?? [],
      () =>
        fastify.prisma.group.count({
          where: { id: { in: data.groupIds ?? [] }, organizationId },
        }),
    ],
    [
      'geofences',
      data.geofenceIds ?? [],
      () =>
        fastify.prisma.geofence.count({
          where: { id: { in: data.geofenceIds ?? [] }, organizationId },
        }),
    ],
  ];

  for (const [label, ids, count] of checks) {
    if (ids.length === 0) continue;
    if ((await count()) !== new Set(ids).size) {
      badRequest(`Some ${label} do not belong to this organisation`);
    }
  }
}
