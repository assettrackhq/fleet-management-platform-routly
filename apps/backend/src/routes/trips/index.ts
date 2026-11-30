import type { FastifyInstance } from 'fastify';
import coreRoutes from './core.js';
import expenseRoutes from './expenses.js';
import exportRoutes from './export/index.js';
import { tripRecalculationRoutes } from './recalculation.js';

/**
 * Trip Logbook API - combines core, expenses and export routes
 */
export default async function tripRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  await fastify.register(coreRoutes);
  await fastify.register(expenseRoutes);
  await fastify.register(exportRoutes);
  await fastify.register(tripRecalculationRoutes);
}
