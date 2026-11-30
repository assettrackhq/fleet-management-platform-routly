import { GeofencesQueryParamsSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listGeofences } from '../../services/geofences/store.js';
import { geofenceDocs } from './docs.js';
import { transformGeofenceResponse } from './helpers.js';
import { geofenceListResponses } from './responses.js';
import { geofencesQueryDoc } from './schemas.js';

/**
 * Geofence list route
 */
async function listRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/geofences
   * List all geofences with pagination and filters
   */
  fastify.get(
    '/v1/geofences',
    {
      schema: {
        ...requestSchemas({ query: geofencesQueryDoc }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'number', default: 1 },
            limit: { type: 'number', default: 50 },
            search: { type: 'string' },
            category: { type: 'string' },
            groupId: { type: 'string' },
            isActive: { type: 'boolean' },
          },
        },
        ...geofenceDocs.list,
        tags: ['geofences'],
        response: geofenceListResponses.response,
      },
      config: { responseSchemas: geofenceListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = GeofencesQueryParamsSchema.parse(request.query);
      const { page, limit, includeGeometry } = query;

      const { rows, total } = await listGeofences(fastify, request, organizationId, query);
      const data = rows.map((geofence) => transformGeofenceResponse(geofence, { includeGeometry }));

      return reply.send({
        data,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    }
  );
}

export default listRoutes;
