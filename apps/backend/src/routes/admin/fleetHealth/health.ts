import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { getFleetHealth } from '../../../services/fleetHealth/health.js';
import { fleetHealthResponses } from './responses.js';
import { querySchema } from './schemas.js';

/**
 * One page's worth of "is the data actually arriving".
 *
 * Answers in a single round trip what otherwise requires an SSH session and
 * four hand-written queries: devices reporting into nothing, vehicles that have
 * gone quiet, and how far behind each vehicle is.
 *
 * `requireManager`, not super-admin: this is operational, and the person who
 * notices a truck stopped reporting is the person running the fleet.
 */

/** The result changes at the speed telemetry arrives, not faster. */
const CACHE_SECONDS = 60;

export function registerHealthRoute(fastify: FastifyInstance) {
  const { requireManager } = fastify;

  fastify.get(
    '/v1/admin/fleet-health',
    {
      preHandler: [requireManager],
      schema: {
        ...requestSchemas({ query: querySchema }),
        operationId: 'getFleetHealth',
        summary: 'Get fleet ingest health',
        description:
          'Returns ingest status, devices reporting with no vehicle, silent vehicles and per-vehicle data freshness over a look-back window. Cached for 60 seconds. Requires MANAGER role or higher.',
        tags: ['admin', 'health'],
        response: fleetHealthResponses.response,
      },
      config: { responseSchemas: fleetHealthResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { days } = querySchema.parse(request.query);
      const health = await getFleetHealth(fastify, requireOrganizationId(request), days);

      const ingest = fastify.ingestHealth ? await fastify.ingestHealth.status() : null;

      reply.header('cache-control', `private, max-age=${CACHE_SECONDS}`);
      return reply.send({
        ingest,
        ...health,
        counts: {
          unclaimed: health.unclaimed.length,
          silent: health.silent.length,
          reporting: health.freshness.length,
        },
      });
    }
  );
}
