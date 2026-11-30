import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { neighboursIn, recordNeighboursSchema } from '../../lib/neighbours.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { responseSchemas } from '../../lib/openapi/response.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { getOfflineThresholdMinutes } from '../../services/settings.js';
import { orderedVehicleIds } from '../../services/vehicles/list/order.js';
import { resolveListScope } from '../../services/vehicles/list/scope.js';
import { getOfflineThresholdMs, resolveRange } from './helpers.js';
import { vehicleIdParam, vehicleNeighboursQuerySchema } from './schemas.js';

const vehicleNeighboursResponses = responseSchemas({ 200: recordNeighboursSchema });

/**
 * GET /v1/vehicles/:id/neighbours — the vehicles either side of one vehicle
 * in the fleet list as it would be ordered under the same filters.
 *
 * note: reads the whole filtered fleet in order, as the telemetry-ordered
 * list page already does; fleets are bounded by the organisation, not by
 * time, so this stays one pass over at most a few thousand rows.
 */
export default async function neighbourRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/vehicles/:id/neighbours',
    {
      schema: {
        ...requestSchemas({ params: vehicleIdParam }),
        ...requestSchemas({ query: vehicleNeighboursQuerySchema }),
        operationId: 'getVehicleNeighbours',
        summary: "Read a vehicle's previous and next vehicle",
        description:
          'Takes the vehicle list filters and order (`sort`, `dir`, search, group, driver, active flag, live status or active state, and the stats window) and answers which vehicles come before and after this one, its 1-based position and the list total. `position` is null and both neighbours are null when the filters leave the vehicle out. Users restricted to specific vehicles only see those.',
        tags: ['vehicles'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        response: vehicleNeighboursResponses.response,
      },
      config: { responseSchemas: vehicleNeighboursResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);
      const query = vehicleNeighboursQuerySchema.parse(request.query);
      const { start, endExclusive } = resolveRange(query);
      const offlineThresholdMs = getOfflineThresholdMs(
        await getOfflineThresholdMinutes(fastify, organizationId)
      );

      const { where, statusMatch } = await resolveListScope(
        fastify,
        request,
        organizationId,
        query
      );
      const ids = await orderedVehicleIds(fastify, where, {
        statusMatch,
        sort: query.sort,
        dir: query.dir,
        offlineThresholdMs,
        start,
        endExclusive,
      });
      return reply.send(neighboursIn(ids, id));
    }
  );
}
