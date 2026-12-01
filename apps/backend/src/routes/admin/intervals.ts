import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { IntervalBackfill } from 'fleet-telematics-analytics';
import { z } from 'zod';
import { requestSchemas } from '../../lib/openapi/request.js';
import { responseSchemas } from '../../lib/openapi/response.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { routlyJobContext } from '../../services/calculators/routlyContext.js';
import { findVehicleInOrganization } from '../../services/vehicles/lookup.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';

const backfillBody = z.object({
  vehicleId: z.string().uuid().describe('Id of the vehicle to replay.'),
  from: z.coerce.date().describe('Start of the range to replay, ISO 8601 date-time.'),
  to: z.coerce.date().describe('End of the range to replay, ISO 8601 date-time.'),
});

/** `IntervalBackfill.run()`: what the replay did. */
const backfillResponses = responseSchemas({
  200: z.looseObject({
    messagesReplayed: z.number(),
    intervalsWritten: z.number(),
    intervalsReplaced: z.number(),
  }),
});

/**
 * Replaying a range after a configuration change.
 *
 * Explicit rather than automatic: recomputing everything whenever a threshold
 * moves makes a fleet's history change under it without anyone asking, and the
 * numbers a tax logbook was built on are exactly the ones that must not.
 */
export default async function adminIntervalRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/admin/intervals/backfill',
    {
      preHandler: [fastify.requireAdmin],
      schema: {
        ...requestSchemas({ body: backfillBody }),
        operationId: 'backfillIntervals',
        summary: 'Backfill vehicle intervals',
        description:
          'Replays stored messages of one vehicle in a time range through the calculators and rewrites its intervals, for use after a configuration change. Replaces existing intervals in the range; responds 400 when the range exceeds what storage can answer. Requires ADMIN role or higher.',
        tags: ['admin'],
        response: backfillResponses.response,
      },
      config: { responseSchemas: backfillResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const body = backfillBody.parse(request.body);

      const vehicle = await findVehicleInOrganization(fastify, body.vehicleId, organizationId);
      if (!vehicle) notFound('Vehicle not found');

      try {
        return reply.send(await new IntervalBackfill(routlyJobContext(fastify)).run(body));
      } catch (error) {
        // The range limits are a property of what storage can answer, so a bad
        // request deserves the reason rather than a 500.
        badRequest(error instanceof Error ? error.message : 'Backfill failed');
      }
    }
  );
}
