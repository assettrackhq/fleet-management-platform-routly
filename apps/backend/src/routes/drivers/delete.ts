import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { deactivateDriver } from '../../services/drivers/store.js';
import { driverIdParam } from './schemas.js';

/**
 * Driver delete routes
 */
async function driverDeleteRoutes(fastify: FastifyInstance) {
  /**
   * DELETE /v1/drivers/:id
   * Soft delete a driver (set isActive = false)
   */
  fastify.delete(
    '/v1/drivers/:id',
    {
      schema: {
        operationId: 'deleteDriver',
        summary: 'Deactivate a driver',
        description:
          'Soft delete: sets isActive to false and keeps the driver record and its history. Vehicle assignments are not changed. Returns 204 with no body. Requires MANAGER role or above.',
        tags: ['drivers'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Driver ID (UUID), as returned by listDrivers.' },
          },
          required: ['id'],
        },
        response: { 204: { description: 'Driver deactivated' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = driverIdParam.parse(request.params);

      await deactivateDriver(fastify, organizationId, id);

      return reply.code(204).send();
    }
  );
}

export default driverDeleteRoutes;
