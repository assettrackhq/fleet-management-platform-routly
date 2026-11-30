import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { findSensorCheckVehicle } from '../../services/vehicles/lookup.js';
import { notFound } from '../../utils/httpErrors.js';
import { sensorValidationResponses } from './responses.js';
import { sensorValidationSchema, vehicleIdParam } from './schemas.js';
import { checkUnitSensor } from './unitSensors/preview.js';

/**
 * Vehicle sensor validation routes
 */
async function sensorRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/vehicles/:id/validate-sensors
   * Validate sensor configuration for a vehicle
   */
  fastify.post(
    '/v1/vehicles/:id/validate-sensors',
    {
      schema: {
        ...requestSchemas({ body: sensorValidationSchema }),
        operationId: 'validateVehicleSensors',
        summary: 'Validate a sensor mapping',
        description:
          'Checks one sensor without saving and previews readings from a supplied message or recent telemetry. Requires MANAGER role or above.',
        tags: ['vehicles'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Vehicle ID (UUID), as returned by listVehicles.' },
          },
          required: ['id'],
        },
        response: sensorValidationResponses.response,
      },
      config: { responseSchemas: sensorValidationResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);
      const body = sensorValidationSchema.parse(request.body);

      const vehicle = await findSensorCheckVehicle(fastify, id);

      if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only access their accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      return reply.send(
        await checkUnitSensor(fastify, vehicle, body.sensor, {
          sensorId: body.sensorId,
          message: body.message,
        })
      );
    }
  );
}

export default sensorRoutes;
