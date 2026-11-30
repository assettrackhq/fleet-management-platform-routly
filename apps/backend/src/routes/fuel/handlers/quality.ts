import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { statsByVehicle } from '../../../services/devices/windowedStats.js';
import { resolveFuelQuality } from '../../../services/fuel/utils.js';
import { fuelQualityVehicles } from '../../../services/fuel/vehicles.js';
import { parseQuery } from '../../events/helpers.js';
import { fuelQualityQuerySchema } from '../schemas.js';

export async function qualityHandler(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = parseQuery(fuelQualityQuerySchema, request.query);
  const { from, to, vehicleId } = query;
  const organizationId = requireOrganizationId(request);

  const where: Prisma.VehicleWhereInput = { organizationId, archivedAt: null };
  if (vehicleId) where.id = vehicleId;

  // RBAC: scope the vehicle set.
  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (accessibleIds !== null) {
    if (vehicleId && !accessibleIds.includes(vehicleId)) {
      return reply.send({ from, to, rows: [] });
    }
    if (!vehicleId) where.id = { in: accessibleIds };
  }

  const vehicles = await fuelQualityVehicles(fastify.prisma, where);

  const statsOfVehicle = await statsByVehicle(
    fastify.prisma,
    fastify.telemetry,
    vehicles.map((v) => v.id),
    new Date(from),
    new Date(to)
  );

  const rows = vehicles.map((vehicle) => {
    const stats = statsOfVehicle.get(vehicle.id);
    const quality = resolveFuelQuality(vehicle, stats ?? undefined);
    return {
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      quality,
      fuelPoints: stats?.fuel_points ?? 0,
    };
  });

  return reply.send({ from, to, rows });
}
