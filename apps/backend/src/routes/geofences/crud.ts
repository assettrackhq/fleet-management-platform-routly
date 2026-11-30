import { CreateGeofenceSchema, UpdateGeofenceSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { canAccessGeofence } from '../../services/geofences/access.js';
import {
  assertGeofenceGroupInOrganization,
  assertVehiclesInOrganization,
  createGeofence,
  findGeofence,
  updateGeofence,
} from '../../services/geofences/store.js';
import { notFound, unauthorized } from '../../utils/httpErrors.js';
import { geofenceDocs } from './docs.js';
import { buildGeofenceUpdateData } from './helpers.js';
import { geofenceCreateResponses, geofenceUpdateResponses } from './responses.js';
import { createGeofenceDoc, geofenceIdParam, updateGeofenceDoc } from './schemas.js';

/**
 * Geofence CRUD routes (create, update)
 */
async function crudRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/geofences
   * Create a new geofence
   */
  fastify.post(
    '/v1/geofences',
    {
      schema: {
        ...requestSchemas({ body: createGeofenceDoc }),
        ...geofenceDocs.create,
        tags: ['geofences'],
        response: geofenceCreateResponses.response,
      },
      config: { responseSchemas: geofenceCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      if (!organizationId) {
        unauthorized('Organization context required');
      }
      const data = CreateGeofenceSchema.parse(request.body);

      if (data.vehicleIds?.length) {
        await assertVehiclesInOrganization(fastify, organizationId, data.vehicleIds);
      }
      if (data.groupId) {
        await assertGeofenceGroupInOrganization(fastify, organizationId, data.groupId);
      }

      const geofence = await createGeofence(fastify, organizationId, data);

      // Transform Prisma relation names to camelCase for frontend consistency
      return reply.code(201).send({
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

  /**
   * PATCH /v1/geofences/:id
   * Update a geofence
   */
  fastify.patch(
    '/v1/geofences/:id',
    {
      schema: {
        ...requestSchemas({ body: updateGeofenceDoc }),
        ...requestSchemas({ params: geofenceIdParam }),
        ...geofenceDocs.update,
        tags: ['geofences'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: geofenceUpdateResponses.response,
      },
      config: { responseSchemas: geofenceUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = geofenceIdParam.parse(request.params);
      const data = UpdateGeofenceSchema.parse(request.body);

      const existing = await findGeofence(fastify, id);
      if (!existing || (organizationId && existing.organizationId !== organizationId)) {
        notFound('Geofence not found');
      }

      // RBAC: grant-restricted USERs may only mutate accessible geofences.
      if (!(await canAccessGeofence(fastify, request, existing))) {
        notFound('Geofence not found');
      }

      if (data.vehicleIds !== undefined && data.vehicleIds.length > 0) {
        await assertVehiclesInOrganization(fastify, organizationId, data.vehicleIds);
      }
      if (data.groupId !== undefined && data.groupId !== null) {
        await assertGeofenceGroupInOrganization(fastify, organizationId, data.groupId);
      }

      const geofence = await updateGeofence(fastify, id, buildGeofenceUpdateData(data));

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

export default crudRoutes;
