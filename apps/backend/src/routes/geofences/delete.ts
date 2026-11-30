import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { canAccessGeofence } from '../../services/geofences/access.js';
import { deleteGeofence, findGeofence } from '../../services/geofences/store.js';
import { notFound } from '../../utils/httpErrors.js';
import { geofenceDocs } from './docs.js';
import { geofenceIdParam } from './schemas.js';

/**
 * Geofence delete route
 */
async function deleteRoutes(fastify: FastifyInstance) {
  /**
   * DELETE /v1/geofences/:id
   * Delete a geofence
   */
  fastify.delete(
    '/v1/geofences/:id',
    {
      schema: {
        ...requestSchemas({ params: geofenceIdParam }),
        ...geofenceDocs.delete,
        tags: ['geofences'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: { 204: { description: 'Geofence deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = geofenceIdParam.parse(request.params);

      const geofence = await findGeofence(fastify, id);
      if (!geofence || (organizationId && geofence.organizationId !== organizationId)) {
        notFound('Geofence not found');
      }

      // RBAC: grant-restricted USERs may only delete accessible geofences.
      if (!(await canAccessGeofence(fastify, request, geofence))) {
        notFound('Geofence not found');
      }

      await deleteGeofence(fastify, id);
      return reply.code(204).send();
    }
  );
}

export default deleteRoutes;
