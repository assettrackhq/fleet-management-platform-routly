import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { canAccessGroup, resolveVehicleScope, scopeMatcher } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { findGroupDetail } from '../../services/groups/store.js';
import { notFound } from '../../utils/httpErrors.js';
import { groupDetailResponses } from './responses.js';
import { groupIdParam } from './schemas.js';

/**
 * Group detail routes
 */
async function groupDetailRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/groups/:id
   * Get group by ID with vehicles
   */
  fastify.get(
    '/v1/groups/:id',
    {
      schema: {
        operationId: 'getGroup',
        summary: 'Get a group',
        description:
          "Returns one group with its parent, direct children and the vehicles in it. Returns 404 if the group does not exist in the organization or is outside the caller's access.",
        tags: ['groups'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Group ID (UUID), as returned by listGroups.' },
          },
          required: ['id'],
        },
        response: groupDetailResponses.response,
      },
      config: { responseSchemas: groupDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = groupIdParam.parse(request.params);

      const group = await findGroupDetail(fastify, id);

      if (!group || (organizationId && group.organizationId !== organizationId)) {
        notFound('Group not found');
      }

      // RBAC: grant-restricted USERs may only access their accessible groups,
      // and the vehicles relation is filtered to accessible vehicles.
      if (!(await canAccessGroup(fastify, request, id))) {
        notFound('Group not found');
      }

      // Set-backed: this filter is the one place the two lengths multiply, and
      // a group of a thousand vehicles against a grant of twenty thousand is
      // twenty million comparisons per request.
      const inScope = scopeMatcher(await resolveVehicleScope(fastify, request));
      const vehicles = group.vehicles.filter((vehicle) => inScope(vehicle.id));

      return reply.send({
        ...group,
        vehicles: vehicles.map((v) => ({ ...v, isActive: v.archivedAt === null })),
        vehicleCount: vehicles.length,
      });
    }
  );
}

export default groupDetailRoutes;
