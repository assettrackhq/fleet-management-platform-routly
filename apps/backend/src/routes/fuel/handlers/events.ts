import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { countFuelEvents, queryFuelEvents } from '../../../services/fuel/index.js';
import type { FuelEventQueryFilters } from '../../../services/fuel/types.js';
import { parseQuery } from '../../events/helpers.js';
import { fuelEventsQuerySchema } from '../schemas.js';

export async function eventsHandler(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = parseQuery(fuelEventsQuerySchema, request.query);
  const {
    page = 1,
    limit = 25,
    from,
    to,
    type,
    vehicleId,
    groupId,
    driverId,
    minVolume,
    suddenOnly,
    sort,
    dir,
  } = query;
  const organizationId = requireOrganizationId(request);

  // RBAC: scope to the accessible vehicle set; reject a non-accessible explicit
  // vehicleId by returning an empty result.
  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (vehicleId && accessibleIds !== null && !accessibleIds.includes(vehicleId)) {
    return reply.send({ data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
  }

  const filters: FuelEventQueryFilters = {
    from: new Date(from),
    to: new Date(to),
    type,
    vehicleId,
    vehicleIds: accessibleIds ?? undefined,
    groupId,
    driverId,
    organizationId,
    minVolume,
    suddenOnly,
    sort,
    dir,
  };

  const [total, rows] = await Promise.all([
    countFuelEvents(fastify.prisma, filters),
    queryFuelEvents(fastify.prisma, filters, { page, limit }),
  ]);

  return reply.send({
    data: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}
