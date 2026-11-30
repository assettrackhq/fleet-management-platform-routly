import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { DriverAssignmentService } from '../../services/drivers/DriverAssignmentService.js';
import { findDriverInOrganization, findVehicleWithDriver } from '../../services/vehicles/driver.js';
import { findVehicle } from '../../services/vehicles/store.js';
import { notFound } from '../../utils/httpErrors.js';
import { driverAssignmentResponses } from './responses.js';
import { driverAssignSchema, vehicleIdParam } from './schemas.js';

/**
 * Vehicle driver assignment routes
 */
async function driverRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/vehicles/:id/driver
   * Assign a driver to a vehicle
   */
  fastify.post(
    '/v1/vehicles/:id/driver',
    {
      schema: {
        ...requestSchemas({ body: driverAssignSchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        body: {
          type: 'object',
          properties: { driverId: { type: 'string' } },
          required: ['driverId'],
        },
        operationId: 'assignVehicleDriver',
        summary: 'Assign a driver to a vehicle',
        description:
          "Makes the driver the vehicle's current driver and records a manual assignment interval in the history read by listDriverAssignments. Returns 404 if the driver is not in the organization. Requires MANAGER role or above.",
        tags: ['vehicles'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Vehicle ID (UUID), as returned by listVehicles.' },
          },
          required: ['id'],
        },
        response: driverAssignmentResponses.response,
      },
      config: { responseSchemas: driverAssignmentResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);
      const { driverId } = driverAssignSchema.parse(request.body);

      const vehicle = await findVehicle(fastify, id);

      if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only mutate their accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      const driver = await findDriverInOrganization(fastify, organizationId, driverId);

      if (!driver) {
        notFound('Driver not found');
      }

      await new DriverAssignmentService(fastify.prisma).apply({
        vehicleId: id,
        driverId,
        at: new Date(),
        source: 'MANUAL',
      });

      const updated = await findVehicleWithDriver(fastify, id);

      return reply.send({
        vehicleId: updated.id,
        vehicleName: updated.name,
        driver: updated.driver,
      });
    }
  );

  /**
   * DELETE /v1/vehicles/:id/driver
   * Unassign driver from a vehicle
   */
  fastify.delete(
    '/v1/vehicles/:id/driver',
    {
      schema: {
        operationId: 'unassignVehicleDriver',
        summary: "Unassign a vehicle's driver",
        description:
          "Clears the vehicle's current driver and closes the open assignment interval. Returns 204 with no body. Requires MANAGER role or above.",
        tags: ['vehicles'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Vehicle ID (UUID), as returned by listVehicles.' },
          },
          required: ['id'],
        },
        response: { 204: { description: 'Driver unassigned' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);

      const vehicle = await findVehicle(fastify, id);

      if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only mutate their accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      await new DriverAssignmentService(fastify.prisma).apply({
        vehicleId: id,
        driverId: null,
        at: new Date(),
        source: 'MANUAL',
      });

      return reply.code(204).send();
    }
  );
}

export default driverRoutes;
