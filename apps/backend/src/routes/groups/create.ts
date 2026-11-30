import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { assertParentInOrganization, createGroup } from '../../services/groups/store.js';
import { groupCreateResponses } from './responses.js';
import { createGroupSchema } from './schemas.js';

/**
 * Group create routes
 */
async function groupCreateRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/groups
   * Create a new group
   */
  fastify.post(
    '/v1/groups',
    {
      schema: {
        ...requestSchemas({ body: createGroupSchema }),
        operationId: 'createGroup',
        summary: 'Create a group',
        description:
          'Creates a vehicle group, optionally nested under parentId, and returns it. Requires MANAGER role or above. Fails with 400 if the parent group does not exist in the organization.',
        tags: ['groups'],
        response: groupCreateResponses.response,
      },
      config: { responseSchemas: groupCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = createGroupSchema.parse(request.body);

      if (data.parentId) await assertParentInOrganization(fastify, organizationId, data.parentId);

      const group = await createGroup(fastify, organizationId, data);

      return reply.code(201).send(group);
    }
  );
}

export default groupCreateRoutes;
