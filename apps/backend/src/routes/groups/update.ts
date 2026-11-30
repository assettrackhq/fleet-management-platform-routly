import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessGroup } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { isCircularParent } from '../../services/groups/hierarchy.js';
import { assertParentInOrganization, findGroup, updateGroup } from '../../services/groups/store.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';
import { groupUpdateResponses } from './responses.js';
import { groupIdParam, updateGroupSchema } from './schemas.js';

/**
 * Group update routes
 */
async function groupUpdateRoutes(fastify: FastifyInstance) {
  /**
   * PATCH /v1/groups/:id
   * Update a group
   */
  fastify.patch(
    '/v1/groups/:id',
    {
      schema: {
        ...requestSchemas({ body: updateGroupSchema }),
        operationId: 'updateGroup',
        summary: 'Update a group',
        description:
          "Partially updates a group's name, description or parent; only the fields sent change. Setting parentId moves the group and its subtree. Requires MANAGER role or above. Fails with 400 if the new parent does not exist, is the group itself or one of its descendants.",
        tags: ['groups'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Group ID (UUID), as returned by listGroups.' },
          },
          required: ['id'],
        },
        response: groupUpdateResponses.response,
      },
      config: { responseSchemas: groupUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = groupIdParam.parse(request.params);
      const data = updateGroupSchema.parse(request.body);

      // Check if group exists and belongs to user's organization
      const existing = await findGroup(fastify, id);

      if (!existing || (organizationId && existing.organizationId !== organizationId)) {
        notFound('Group not found');
      }

      // RBAC: grant-restricted USERs may only mutate accessible groups.
      if (!(await canAccessGroup(fastify, request, id))) {
        notFound('Group not found');
      }

      // Check if parent exists, belongs to same organization, and prevent circular reference
      if (data.parentId) {
        if (data.parentId === id) {
          badRequest('Group cannot be its own parent');
        }
        await assertParentInOrganization(fastify, organizationId, data.parentId);
        const hasCycle = await isCircularParent(fastify, id, data.parentId);
        if (hasCycle) {
          badRequest('Group cannot be moved under its own descendant');
        }
      }

      const group = await updateGroup(fastify, id, data);

      return reply.send(group);
    }
  );
}

export default groupUpdateRoutes;
