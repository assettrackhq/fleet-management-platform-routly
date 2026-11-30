import { CreateDriverSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { getDriverIdentificationService } from '../../services/drivers/DriverIdentificationService.js';
import { createDriver } from '../../services/drivers/store.js';
import { conflict } from '../../utils/httpErrors.js';
import { isUniqueDriverKeyViolation, serializeDriver } from './helpers.js';
import { driverCreateResponses } from './responses.js';
import { createDriverDocs } from './schemas.js';

/**
 * Driver create routes
 */
async function driverCreateRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/drivers
   * Create a new driver
   */
  fastify.post(
    '/v1/drivers',
    {
      schema: {
        ...requestSchemas({ body: createDriverDocs }),
        operationId: 'createDriver',
        summary: 'Create a driver',
        description:
          "Creates a driver in the caller's organization and returns it with status 201. The driverKey, if given, is used immediately to identify the driver from telemetry. Requires MANAGER role or above. Fails with 409 if the driverKey is already used in the organization.",
        tags: ['drivers'],
        response: driverCreateResponses.response,
      },
      config: { responseSchemas: driverCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = CreateDriverSchema.parse(request.body);

      try {
        const driver = await createDriver(fastify, organizationId, data);

        // Invalidate the driver-key resolution cache so the new key resolves.
        if (organizationId) {
          getDriverIdentificationService(fastify.prisma).invalidateOrganization(organizationId);
        }

        return reply.code(201).send(serializeDriver(driver));
      } catch (error) {
        if (isUniqueDriverKeyViolation(error)) {
          conflict('A driver with this driver key already exists in this organization');
        }
        throw error;
      }
    }
  );
}

export default driverCreateRoutes;
