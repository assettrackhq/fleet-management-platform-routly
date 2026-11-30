import type { FastifyInstance } from 'fastify';
import { registerExportRoutes } from './export.js';
import { registerGenerateRoutes } from './generate.js';
import { registerRunRoutes } from './runs.js';
import { registerTemplateRoutes } from './templates.js';

/**
 * Reports API routes
 */
export default async function reportRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  // Register template CRUD routes
  await registerTemplateRoutes(fastify);
  await registerRunRoutes(fastify);

  // Register report generation and export routes
  await registerGenerateRoutes(fastify);

  await registerExportRoutes(fastify);

  fastify.log.info('Reports routes registered');
}
