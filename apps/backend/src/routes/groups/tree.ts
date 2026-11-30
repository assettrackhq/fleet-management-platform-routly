import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listGroupsForTree } from '../../services/groups/store.js';
import { groupTreeNodeComponent, groupTreeResponses } from './responses.js';
import { groupTreeQuerySchema, type TreeNode } from './schemas.js';

/**
 * Group tree routes
 */
async function groupTreeRoutes(fastify: FastifyInstance) {
  // Shared component for the recursive tree node (see `responses.ts`): without
  // it the docs reference a schema that does not exist.
  fastify.addSchema(groupTreeNodeComponent);

  /**
   * GET /v1/groups/tree
   * Get groups as a hierarchical tree
   */
  fastify.get(
    '/v1/groups/tree',
    {
      schema: {
        ...requestSchemas({ query: groupTreeQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            search: { type: 'string' },
            limit: { type: 'number', default: 200 },
          },
        },
        operationId: 'getGroupTree',
        summary: 'Get the group tree',
        description:
          'Returns all groups nested as a tree (root groups with children and vehicle counts), sorted by name. Prefer this over listGroups to see the whole hierarchy in one call. Capped by limit.',
        tags: ['groups'],
        response: groupTreeResponses.response,
      },
      config: { responseSchemas: groupTreeResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = groupTreeQuerySchema.parse(request.query);
      const { search, limit } = query;

      const groups = await listGroupsForTree(fastify, request, organizationId, search, limit);

      // Build tree structure
      const groupMap = new Map<string, TreeNode>();
      const rootGroups: TreeNode[] = [];

      // First pass: create all nodes
      for (const group of groups) {
        groupMap.set(group.id, {
          id: group.id,
          name: group.name,
          description: group.description,
          vehicleCount: group._count.vehicles,
          children: [],
        });
      }

      // Second pass: build tree
      for (const group of groups) {
        const node = groupMap.get(group.id)!;
        if (group.parentId && groupMap.has(group.parentId)) {
          groupMap.get(group.parentId)!.children.push(node);
        } else {
          rootGroups.push(node);
        }
      }

      return reply.send({
        tree: rootGroups,
        meta: {
          total: groups.length,
          limit,
          truncated: groups.length >= limit,
        },
      });
    }
  );
}

export default groupTreeRoutes;
