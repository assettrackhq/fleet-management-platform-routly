import { CheckPointSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { isPointInGeofence } from 'fleet-telematics-analytics';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { geofencesToCheck } from '../../services/geofences/store.js';
import { geofenceDocs } from './docs.js';
import { checkPointResponses } from './responses.js';
import { checkPointDoc } from './schemas.js';

/**
 * Check point in geofence route
 */
async function checkPointRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/geofences/check-point
   * Check if a point is inside any geofence
   */
  fastify.post(
    '/v1/geofences/check-point',
    {
      schema: {
        ...requestSchemas({ body: checkPointDoc }),
        ...geofenceDocs.checkPoint,
        tags: ['geofences'],
        response: checkPointResponses.response,
      },
      config: { responseSchemas: checkPointResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = CheckPointSchema.parse(request.body);
      const { lat, lon, vehicleId } = data;

      // RBAC: a restricted USER cannot probe a vehicle outside their set.
      if (vehicleId && !(await canAccessVehicle(fastify, request, vehicleId))) {
        return reply.send({ lat, lon, vehicleId, geofences: [], count: 0 });
      }

      const geofences = await geofencesToCheck(fastify, request, organizationId, vehicleId);

      const containingGeofences = geofences.filter((g) => isPointInGeofence(lat, lon, g));

      return reply.send({
        lat,
        lon,
        vehicleId: vehicleId ?? null,
        geofences: containingGeofences,
        count: containingGeofences.length,
      });
    }
  );
}

export default checkPointRoutes;
