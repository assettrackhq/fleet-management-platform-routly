import type { FastifyInstance } from 'fastify';
import eventDetailRoutes from './detail.js';
import journalRoutes from './journal/index.js';
import eventListRoutes from './list.js';
import eventSummaryRoutes from './summary.js';
import tripEventsRoutes from './trips.js';
import eventTypesRoutes from './types.js';

/**
 * Event API routes - Main entry point
 * Registers all event-related sub-routes
 */
export default async function eventRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  // Register all sub-route modules
  await fastify.register(eventTypesRoutes);
  await fastify.register(eventListRoutes);
  await fastify.register(journalRoutes);
  await fastify.register(eventDetailRoutes);
  await fastify.register(eventSummaryRoutes);
  await fastify.register(tripEventsRoutes);
}

export * from './helpers.js';
// Re-export schemas and helpers for external use
export * from './schemas.js';
