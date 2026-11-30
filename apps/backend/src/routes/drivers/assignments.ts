import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listAssignments } from '../../services/drivers/store.js';
import { assignmentListResponses } from './responses.js';

const query = z.object({
  vehicleId: z.string().uuid().optional().describe('Only intervals on this vehicle (UUID).'),
  driverId: z.string().uuid().optional().describe('Only intervals of this driver (UUID).'),
  from: z.coerce
    .date()
    .optional()
    .describe('Window start, ISO 8601 UTC. Intervals that ended before it are excluded.'),
  to: z.coerce
    .date()
    .optional()
    .describe('Window end, ISO 8601 UTC. Intervals that started after it are excluded.'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(500)
    .default(100)
    .describe('Maximum intervals returned, 1-500. Defaults to 100.'),
});

/**
 * Who was driving what, and when.
 *
 * The history the driver pivot and driver-scoped reports read. Overlap rather
 * than containment: an assignment that started before the window and is still
 * open belongs in it, because that is the one that was in force.
 */
export default async function assignmentRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/driver-assignments',
    {
      schema: {
        operationId: 'listDriverAssignments',
        summary: 'List driver assignment history',
        description:
          'Returns who drove which vehicle and when, newest first, as intervals with startedAt, endedAt (null while still open), the driver and the vehicle. With from/to, returns every interval that overlaps the window, including ones that began earlier and are still open. Users restricted to specific vehicles only see those vehicles.',
        tags: ['drivers'],
        ...requestSchemas({ query }),
        querystring: {
          type: 'object',
          properties: {
            vehicleId: { type: 'string' },
            driverId: { type: 'string' },
            from: { type: 'string' },
            to: { type: 'string' },
            limit: { type: 'number', default: 100 },
          },
        },
        response: assignmentListResponses.response,
      },
      config: { responseSchemas: assignmentListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const params = query.parse(request.query);

      const data = await listAssignments(fastify, request, organizationId, params);

      return reply.send({ data });
    }
  );
}
