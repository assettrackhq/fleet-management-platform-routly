import type { FastifyInstance } from 'fastify';
import { classifyRoutes } from './classify.js';
import { csvExportRoutes } from './csv.js';
import { summaryRoutes } from './summary.js';

// Re-export helper for backwards compatibility
export { buildTripsSummaryResponse } from './helpers.js';

/**
 * Trip Export and Bulk Actions API routes
 */
export default async function exportRoutes(fastify: FastifyInstance) {
  await fastify.register(csvExportRoutes);
  await fastify.register(classifyRoutes);
  await fastify.register(summaryRoutes);
}
