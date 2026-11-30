import type { FastifyInstance } from 'fastify';
import liveRoutes from './live.js';
import streamRoutes from './stream.js';

/**
 * Fleet-wide views: the whole fleet as one answer, rather than one vehicle at a
 * time. Separate from `/v1/vehicles`, which is the CRUD and period-aggregate
 * surface, because the two answer different questions about the same rows.
 */
export default async function fleetRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);
  await fastify.register(liveRoutes);
  await fastify.register(streamRoutes);
}

export * from '../../services/fleetStream/sensors.js';
