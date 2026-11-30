import { DriversQueryParamsSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listDriversPage } from '../../services/drivers/store.js';
import { serializeDriver } from './helpers.js';
import { driverListResponses } from './responses.js';
import { driversQueryDocs } from './schemas.js';

/**
 * Driver list routes
 */
async function driverListRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/drivers
   * List all drivers with pagination and search
   */
  fastify.get(
    '/v1/drivers',
    {
      schema: {
        ...requestSchemas({ query: driversQueryDocs }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'number', default: 1 },
            limit: { type: 'number', default: 20 },
            search: { type: 'string' },
            isActive: { type: 'boolean' },
            hasDriverKey: { type: 'boolean' },
          },
        },
        operationId: 'listDrivers',
        summary: 'List drivers',
        description:
          "Returns a page of the organization's drivers sorted by name, each with contact details, licence data, driver key and the number of vehicles currently assigned. Filter by search text, active flag or whether a telemetry driver key is set. Users restricted to specific vehicles only see drivers attached to those.",
        tags: ['drivers'],
        response: driverListResponses.response,
      },
      config: { responseSchemas: driverListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = DriversQueryParamsSchema.parse(request.query);
      const { page, limit } = query;

      const { drivers, total } = await listDriversPage(fastify, request, organizationId, query);

      // Transform response
      const data = drivers.map((driver) => ({
        ...serializeDriver(driver),
        vehicleCount: driver._count.assignments,
      }));

      return reply.send({
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    }
  );
}

export default driverListRoutes;
