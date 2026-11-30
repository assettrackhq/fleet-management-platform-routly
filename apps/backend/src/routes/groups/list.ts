import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listGroupsPage } from '../../services/groups/store.js';
import { groupListResponses } from './responses.js';
import { groupQuerySchema } from './schemas.js';

/**
 * Group list routes
 */
async function groupListRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/groups
   * List all groups with pagination
   */
  fastify.get(
    '/v1/groups',
    {
      schema: {
        ...requestSchemas({ query: groupQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'number', default: 1 },
            limit: { type: 'number', default: 50 },
            search: { type: 'string' },
            parentId: { type: 'string' },
          },
        },
        operationId: 'listGroups',
        summary: 'List vehicle groups',
        description:
          "Returns a page of the organization's vehicle groups sorted by name, each with its parent, direct children and vehicle count. Filter by search text or by parentId to walk the hierarchy one level at a time. Users restricted to specific vehicles only see groups they can access.",
        tags: ['groups'],
        response: groupListResponses.response,
      },
      config: { responseSchemas: groupListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = groupQuerySchema.parse(request.query);
      const { page, limit } = query;
      const { groups, total } = await listGroupsPage(fastify, request, organizationId, query);

      // Transform response
      const data = groups.map((group) => ({
        id: group.id,
        name: group.name,
        description: group.description,
        parentId: group.parentId,
        parent: group.parent,
        children: group.children,
        vehicleCount: group._count.vehicles,
        childCount: group._count.children,
        createdAt: group.createdAt,
        updatedAt: group.updatedAt,
      }));

      return reply.send({
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    }
  );
}

export default groupListRoutes;
