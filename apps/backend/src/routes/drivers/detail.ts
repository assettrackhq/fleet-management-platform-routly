import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { getDriverWithVehicles } from '../../services/drivers/store.js';
import { serializeDriver } from './helpers.js';
import { driverDetailResponses } from './responses.js';
import { driverIdParam } from './schemas.js';

/**
 * Driver detail routes
 */
async function driverDetailRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/drivers/:id
   * Get driver by ID with assigned vehicles
   */
  fastify.get(
    '/v1/drivers/:id',
    {
      schema: {
        operationId: 'getDriver',
        summary: 'Get a driver',
        description:
          "Returns one driver with contact details, licence data, driver key and the vehicles currently assigned. Returns 404 if the driver does not exist in the organization or is outside the caller's access.",
        tags: ['drivers'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Driver ID (UUID), as returned by listDrivers.' },
          },
          required: ['id'],
        },
        response: driverDetailResponses.response,
      },
      config: { responseSchemas: driverDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = driverIdParam.parse(request.params);

      const { driver, vehicles } = await getDriverWithVehicles(
        fastify,
        request,
        organizationId,
        id
      );

      return reply.send({
        ...serializeDriver(driver),
        vehicles: vehicles.map((v) => ({ ...v, isActive: v.archivedAt === null })),
        vehicleCount: vehicles.length,
      });
    }
  );
}

export default driverDetailRoutes;
