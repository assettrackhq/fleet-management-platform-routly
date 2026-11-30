import { UpdateDriverSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { getDriverIdentificationService } from '../../services/drivers/DriverIdentificationService.js';
import { updateDriver } from '../../services/drivers/store.js';
import { conflict } from '../../utils/httpErrors.js';
import { isUniqueDriverKeyViolation, serializeDriver } from './helpers.js';
import { driverUpdateResponses } from './responses.js';
import { driverIdParam, updateDriverDocs } from './schemas.js';

/**
 * Driver update routes
 */
async function driverUpdateRoutes(fastify: FastifyInstance) {
  /**
   * PATCH /v1/drivers/:id
   * Update a driver
   */
  fastify.patch(
    '/v1/drivers/:id',
    {
      schema: {
        ...requestSchemas({ body: updateDriverDocs }),
        operationId: 'updateDriver',
        summary: 'Update a driver',
        description:
          'Partially updates a driver; only the fields sent change. Changing driverKey takes effect for telemetry identification immediately. Requires MANAGER role or above. Fails with 404 if the driver is not found and 409 if the driverKey is already used in the organization.',
        tags: ['drivers'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Driver ID (UUID), as returned by listDrivers.' },
          },
          required: ['id'],
        },
        response: driverUpdateResponses.response,
      },
      config: { responseSchemas: driverUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = driverIdParam.parse(request.params);
      const data = UpdateDriverSchema.parse(request.body);

      try {
        const driver = await updateDriver(fastify, organizationId, id, data);

        // Invalidate the resolution cache for the org so changed keys take effect.
        if (data.driverKey !== undefined) {
          getDriverIdentificationService(fastify.prisma).invalidateOrganization(
            driver.organizationId
          );
        }

        return reply.send(serializeDriver(driver));
      } catch (error) {
        if (isUniqueDriverKeyViolation(error)) {
          conflict('A driver with this driver key already exists in this organization');
        }
        throw error;
      }
    }
  );
}

export default driverUpdateRoutes;
