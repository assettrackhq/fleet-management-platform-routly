import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { handleListVehicles } from './listHandler.js';
import { listQuery } from './listQuery.js';
import { vehicleListResponses } from './responses.js';
import { vehicleQuerySchema } from './schemas.js';

/**
 * Vehicle list routes
 */
async function listRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/vehicles
   * List all vehicles with pagination and filtering
   */
  fastify.get(
    '/v1/vehicles',
    {
      schema: {
        ...requestSchemas({ query: vehicleQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: listQuery,
        operationId: 'listVehicles',
        summary: 'List vehicles',
        description:
          "Returns a page of the organization's vehicles, each with the driver behind the wheel right now (its open assignment), group, last known position and daily stats (distance, trips, speeding and harsh-driving counts, idle minutes, fuel used) for the chosen day or date range. Ordered by the sort parameter (name by default). Filter by search text, group (subgroups included), current driver, active flag, live status or active state. Results are cached for about 10 seconds. Users restricted to specific vehicles only see those.",
        tags: ['vehicles'],
        response: vehicleListResponses.response,
      },
      config: { responseSchemas: vehicleListResponses.check },
    },
    (request: FastifyRequest, reply: FastifyReply) => handleListVehicles(fastify, request, reply)
  );
}

export default listRoutes;
