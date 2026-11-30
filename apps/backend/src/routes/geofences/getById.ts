import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { canAccessGeofence } from '../../services/geofences/access.js';
import { findGeofenceDetail } from '../../services/geofences/store.js';
import { notFound } from '../../utils/httpErrors.js';
import { geofenceDocs } from './docs.js';
import { geofenceDetailResponses } from './responses.js';
import { geofenceIdParam } from './schemas.js';

/**
 * Get geofence by ID route
 */
async function getByIdRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/geofences/:id
   * Get geofence by ID with assigned vehicles
   */
  fastify.get(
    '/v1/geofences/:id',
    {
      schema: {
        ...requestSchemas({ params: geofenceIdParam }),
        ...geofenceDocs.get,
        tags: ['geofences'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: geofenceDetailResponses.response,
      },
      config: { responseSchemas: geofenceDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = geofenceIdParam.parse(request.params);

      const geofence = await findGeofenceDetail(fastify, id);

      if (!geofence || (organizationId && geofence.organizationId !== organizationId)) {
        notFound('Geofence not found');
      }

      // RBAC: grant-restricted USERs may only access org-wide / accessible
      // group / accessible vehicle geofences.
      if (!(await canAccessGeofence(fastify, request, geofence))) {
        notFound('Geofence not found');
      }

      // Transform Prisma relation names to camelCase for frontend consistency
      return reply.send({
        ...geofence,
        group: geofence.GeofenceGroup,
        vehicles: geofence.Vehicle,
        GeofenceGroup: undefined,
        Vehicle: undefined,
        createdAt: geofence.createdAt.toISOString(),
        updatedAt: geofence.updatedAt.toISOString(),
      });
    }
  );
}

export default getByIdRoutes;
