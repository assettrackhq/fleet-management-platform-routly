import type { FastifyInstance } from 'fastify';
import eventActionRoutes from './actions.js';
import alertListRoutes from './list.js';

/**
 * Alerts: the incidents themselves, and the event-type actions that raise them.
 *
 * Everything here is organisation-scoped, so tenancy is required for the whole
 * group; the actions are gated a second time by role, read and write, because an
 * action decides what wakes somebody up at three in the morning.
 */
export default async function alertRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);
  await fastify.register(alertListRoutes);
  await fastify.register(eventActionRoutes);
}
