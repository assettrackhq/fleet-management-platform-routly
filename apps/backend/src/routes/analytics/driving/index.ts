import type { FastifyInstance } from 'fastify';
import { registerSummaryRoutes } from './summary.js';
import { registerViolationRoutes } from './violations.js';

/**
 * Driving Score analytics: `summary` and
 * `daily` score, `violations` and `violations/map` list. Every route resolves
 * its scope through `loadContext` — RBAC, organisation, profile, period.
 */
async function drivingRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  await registerSummaryRoutes(fastify);
  await registerViolationRoutes(fastify);
}

export default drivingRoutes;
