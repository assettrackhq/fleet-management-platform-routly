import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import {
  assertGroupInOrg,
  assertVehicleInOrg,
  resolveTargetUser,
} from '../../../services/grants/access.js';
import {
  grantGroup,
  grantVehicle,
  revokeGroupGrant,
  revokeVehicleGrant,
} from '../../../services/grants/store.js';
import { badRequest, notFound } from '../../../utils/httpErrors.js';
import {
  groupGrantBody,
  groupGrantCreateResponses,
  vehicleGrantBody,
  vehicleGrantCreateResponses,
} from './schemas.js';

export async function grantWriteRoutes(fastify: FastifyInstance) {
  const { requireAdmin } = fastify;
  // POST /v1/admin/grants/vehicles — grant a vehicle to a user
  fastify.post(
    '/v1/admin/grants/vehicles',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: vehicleGrantBody }),
        operationId: 'grantVehicleToUser',
        summary: 'Grant a vehicle to a user',
        description:
          'Makes one vehicle visible to a USER-role account; repeating the call is a no-op. Fails with 404 if the user or vehicle is outside the caller organization and 403 for non-USER roles. Requires ADMIN role or higher.',
        tags: ['admin', 'grants'],
        response: vehicleGrantCreateResponses.response,
      },
      config: { responseSchemas: vehicleGrantCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      if (!organizationId) badRequest('Organization context required');
      const { userId, vehicleId } = vehicleGrantBody.parse(request.body);

      await resolveTargetUser(fastify, organizationId, userId);
      await assertVehicleInOrg(fastify, organizationId, vehicleId);

      const grant = await grantVehicle(fastify, userId, vehicleId, organizationId);

      return reply.code(201).send({
        id: grant.id,
        userId: grant.userId,
        vehicleId: grant.vehicleId,
        createdAt: grant.createdAt.toISOString(),
      });
    }
  );

  // DELETE /v1/admin/grants/vehicles — revoke a vehicle grant
  fastify.delete(
    '/v1/admin/grants/vehicles',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: vehicleGrantBody }),
        operationId: 'revokeVehicleFromUser',
        summary: 'Revoke a vehicle grant',
        description:
          'Removes a vehicle grant from a USER-role account. Fails with 404 if no such grant exists. Requires ADMIN role or higher.',
        tags: ['admin', 'grants'],
        response: { 204: { description: 'Vehicle grant revoked' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { userId, vehicleId } = vehicleGrantBody.parse(request.body);
      await resolveTargetUser(fastify, organizationId, userId);

      const removed = await revokeVehicleGrant(fastify, userId, vehicleId, organizationId);
      if (removed === 0) notFound('Grant not found');

      return reply.code(204).send();
    }
  );

  // POST /v1/admin/grants/groups — grant a group to a user
  fastify.post(
    '/v1/admin/grants/groups',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: groupGrantBody }),
        operationId: 'grantGroupToUser',
        summary: 'Grant a group to a user',
        description:
          'Makes every vehicle of one group visible to a USER-role account; repeating the call is a no-op. Fails with 404 if the user or group is outside the caller organization and 403 for non-USER roles. Requires ADMIN role or higher.',
        tags: ['admin', 'grants'],
        response: groupGrantCreateResponses.response,
      },
      config: { responseSchemas: groupGrantCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      if (!organizationId) badRequest('Organization context required');
      const { userId, groupId } = groupGrantBody.parse(request.body);

      await resolveTargetUser(fastify, organizationId, userId);
      await assertGroupInOrg(fastify, organizationId, groupId);

      const grant = await grantGroup(fastify, userId, groupId, organizationId);

      return reply.code(201).send({
        id: grant.id,
        userId: grant.userId,
        groupId: grant.groupId,
        createdAt: grant.createdAt.toISOString(),
      });
    }
  );

  // DELETE /v1/admin/grants/groups — revoke a group grant
  fastify.delete(
    '/v1/admin/grants/groups',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: groupGrantBody }),
        operationId: 'revokeGroupFromUser',
        summary: 'Revoke a group grant',
        description:
          'Removes a group grant from a USER-role account. Fails with 404 if no such grant exists. Requires ADMIN role or higher.',
        tags: ['admin', 'grants'],
        response: { 204: { description: 'Group grant revoked' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { userId, groupId } = groupGrantBody.parse(request.body);
      await resolveTargetUser(fastify, organizationId, userId);

      const removed = await revokeGroupGrant(fastify, userId, groupId, organizationId);
      if (removed === 0) notFound('Grant not found');

      return reply.code(204).send();
    }
  );
}
