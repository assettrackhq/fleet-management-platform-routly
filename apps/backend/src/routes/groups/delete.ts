import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { canAccessGroup } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { deleteGroup, findGroupWithCounts } from '../../services/groups/store.js';
import { conflict, notFound } from '../../utils/httpErrors.js';
import { groupIdParam } from './schemas.js';

/**
 * Group delete routes
 */
async function groupDeleteRoutes(fastify: FastifyInstance) {
  /**
   * DELETE /v1/groups/:id
   * Delete a group (only if empty)
   */
  fastify.delete(
    '/v1/groups/:id',
    {
      schema: {
        operationId: 'deleteGroup',
        summary: 'Delete a group',
        description:
          'Permanently deletes a group. Fails with 409 if it still has vehicles or subgroups; move or delete those first. Returns 204 with no body. Requires MANAGER role or above.',
        tags: ['groups'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Group ID (UUID), as returned by listGroups.' },
          },
          required: ['id'],
        },
        response: { 204: { description: 'Group deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = groupIdParam.parse(request.params);

      const group = await findGroupWithCounts(fastify, id);

      if (!group || (organizationId && group.organizationId !== organizationId)) {
        notFound('Group not found');
      }

      // RBAC: grant-restricted USERs may only delete accessible groups.
      if (!(await canAccessGroup(fastify, request, id))) {
        notFound('Group not found');
      }

      // Check if group has vehicles
      if (group._count.vehicles > 0) {
        conflict(
          `Cannot delete group with ${group._count.vehicles} vehicle(s). Move vehicles first.`
        );
      }

      // Check if group has children
      if (group._count.children > 0) {
        conflict(
          `Cannot delete group with ${group._count.children} subgroup(s). Delete subgroups first.`
        );
      }

      await deleteGroup(fastify, id);

      return reply.code(204).send();
    }
  );
}

export default groupDeleteRoutes;
