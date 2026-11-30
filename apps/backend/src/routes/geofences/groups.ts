import { CreateGeofenceGroupSchema, UpdateGeofenceGroupSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  createGeofenceGroup,
  deleteGeofenceGroup,
  findGeofenceGroup,
  listGeofenceGroups,
  updateGeofenceGroup,
} from '../../services/geofences/groups.js';
import { conflict, notFound, unauthorized } from '../../utils/httpErrors.js';
import { geofenceDocs } from './docs.js';
import {
  geofenceGroupCreateResponses,
  geofenceGroupListResponses,
  geofenceGroupUpdateResponses,
} from './responses.js';
import { createGroupDoc, groupIdParam, updateGroupDoc } from './schemas.js';

/**
 * Geofence group routes
 */
async function groupRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/geofences/groups
   * List all geofence groups
   */
  fastify.get(
    '/v1/geofences/groups',
    {
      schema: {
        ...geofenceDocs.listGroups,
        tags: ['geofences'],
        response: geofenceGroupListResponses.response,
      },
      config: { responseSchemas: geofenceGroupListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);

      const groups = await listGeofenceGroups(fastify, organizationId);

      const data = groups.map((g) => ({
        id: g.id,
        name: g.name,
        description: g.description,
        color: g.color,
        geofenceCount: g._count.Geofence,
        createdAt: g.createdAt.toISOString(),
        updatedAt: g.updatedAt.toISOString(),
      }));

      return reply.send({ data });
    }
  );

  /**
   * POST /v1/geofences/groups
   * Create a new geofence group
   */
  fastify.post(
    '/v1/geofences/groups',
    {
      schema: {
        ...requestSchemas({ body: createGroupDoc }),
        ...geofenceDocs.createGroup,
        tags: ['geofences'],
        response: geofenceGroupCreateResponses.response,
      },
      config: { responseSchemas: geofenceGroupCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      if (!organizationId) {
        unauthorized('Organization context required');
      }
      const data = CreateGeofenceGroupSchema.parse(request.body);

      const group = await createGeofenceGroup(fastify, organizationId, data);

      return reply.code(201).send({
        id: group.id,
        name: group.name,
        description: group.description,
        color: group.color,
        geofenceCount: 0,
        createdAt: group.createdAt.toISOString(),
        updatedAt: group.updatedAt.toISOString(),
      });
    }
  );

  /**
   * PATCH /v1/geofences/groups/:id
   * Update a geofence group
   */
  fastify.patch(
    '/v1/geofences/groups/:id',
    {
      schema: {
        ...requestSchemas({ body: updateGroupDoc }),
        ...requestSchemas({ params: groupIdParam }),
        ...geofenceDocs.updateGroup,
        tags: ['geofences'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: geofenceGroupUpdateResponses.response,
      },
      config: { responseSchemas: geofenceGroupUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = groupIdParam.parse(request.params);
      const data = UpdateGeofenceGroupSchema.parse(request.body);

      const existing = await findGeofenceGroup(fastify, id);
      if (!existing || (organizationId && existing.organizationId !== organizationId)) {
        notFound('Geofence group not found');
      }

      const group = await updateGeofenceGroup(fastify, existing, data);

      return reply.send({
        id: group.id,
        name: group.name,
        description: group.description,
        color: group.color,
        geofenceCount: group._count.Geofence,
        createdAt: group.createdAt.toISOString(),
        updatedAt: group.updatedAt.toISOString(),
      });
    }
  );

  /**
   * DELETE /v1/geofences/groups/:id
   * Delete a geofence group
   */
  fastify.delete(
    '/v1/geofences/groups/:id',
    {
      schema: {
        ...requestSchemas({ params: groupIdParam }),
        ...geofenceDocs.deleteGroup,
        tags: ['geofences'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: { 204: { description: 'Geofence group deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = groupIdParam.parse(request.params);

      const group = await findGeofenceGroup(fastify, id);

      if (!group || (organizationId && group.organizationId !== organizationId)) {
        notFound('Geofence group not found');
      }

      if (group._count.Geofence > 0) {
        conflict('Cannot delete group with geofences. Move or delete geofences first.');
      }

      await deleteGeofenceGroup(fastify, id);
      return reply.code(204).send();
    }
  );
}

export default groupRoutes;
