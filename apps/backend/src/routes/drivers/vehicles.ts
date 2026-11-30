import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listDriverVehicles } from '../../services/drivers/store.js';
import { driverVehiclesResponses } from './responses.js';
import { driverIdParam } from './schemas.js';

/**
 * Driver vehicles routes
 */
async function driverVehiclesRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/drivers/:id/vehicles
   * Get vehicles assigned to a driver
   */
  fastify.get(
    '/v1/drivers/:id/vehicles',
    {
      schema: {
        operationId: 'listDriverVehicles',
        summary: "List a driver's vehicles",
        description:
          "Returns the vehicles currently assigned to the driver. For history over time use listDriverAssignments. Returns 404 if the driver is not found or outside the caller's access.",
        tags: ['drivers'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Driver ID (UUID), as returned by listDrivers.' },
          },
          required: ['id'],
        },
        response: driverVehiclesResponses.response,
      },
      config: { responseSchemas: driverVehiclesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = driverIdParam.parse(request.params);

      const vehicles = await listDriverVehicles(fastify, request, organizationId, id);

      return reply.send({
        driverId: id,
        vehicles: vehicles.map((v) => ({ ...v, isActive: v.archivedAt === null })),
      });
    }
  );
}

export default driverVehiclesRoutes;
