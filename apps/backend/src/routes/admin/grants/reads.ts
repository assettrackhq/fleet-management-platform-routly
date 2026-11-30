import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { resolveTargetUser } from '../../../services/grants/access.js';
import { listGrantableUsers, listUserGrants } from '../../../services/grants/store.js';
import { badRequest } from '../../../utils/httpErrors.js';
import { grantUsersResponses, userGrantsResponses, userIdParam } from './schemas.js';

/**
 * Grant listings: who holds what. Reading stays with a manager; handing
 * grants out lives in writes.ts with an administrator.
 */
export async function grantReadRoutes(fastify: FastifyInstance) {
  const { requireManager } = fastify;

  // GET /v1/admin/grants/users — list grant-eligible (USER-role) accounts in the
  // caller's org. Manager-scoped + org-scoped, so the grants UI can populate its
  // user picker without the SUPER_ADMIN-only cross-org /v1/admin/users endpoint.
  fastify.get(
    '/v1/admin/grants/users',
    {
      preHandler: [requireManager],
      schema: {
        operationId: 'listGrantUsers',
        summary: 'List users eligible for grants',
        description:
          'Returns the active USER-role accounts of the caller organization, ordered by name, for picking a grant target. Requires MANAGER role or higher.',
        tags: ['admin', 'grants'],
        response: grantUsersResponses.response,
      },
      config: { responseSchemas: grantUsersResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      if (!organizationId) badRequest('Organization context required');
      const users = await listGrantableUsers(fastify, organizationId);
      return reply.send({ users });
    }
  );

  // GET /v1/admin/grants/:userId — list a user's grants
  fastify.get(
    '/v1/admin/grants/:userId',
    {
      preHandler: [requireManager],
      schema: {
        ...requestSchemas({ params: userIdParam }),
        operationId: 'getUserGrants',
        summary: 'List grants of a user',
        description:
          'Returns the vehicle grants and group grants held by one USER-role account, newest first. Requires MANAGER role or higher.',
        tags: ['admin', 'grants'],
        response: userGrantsResponses.response,
      },
      config: { responseSchemas: userGrantsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { userId } = userIdParam.parse(request.params);
      await resolveTargetUser(fastify, organizationId, userId);

      const { vehicleGrants, groupGrants } = await listUserGrants(fastify, userId, organizationId);

      return reply.send({
        userId,
        vehicleGrants: vehicleGrants.map((g) => ({
          id: g.id,
          vehicleId: g.vehicleId,
          vehicle: g.vehicle,
          createdAt: g.createdAt.toISOString(),
        })),
        groupGrants: groupGrants.map((g) => ({
          id: g.id,
          groupId: g.groupId,
          group: g.group,
          createdAt: g.createdAt.toISOString(),
        })),
      });
    }
  );
}
