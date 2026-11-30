import type { FastifyInstance } from 'fastify';
import groupCreateRoutes from './create.js';
import groupDeleteRoutes from './delete.js';
import groupDetailRoutes from './detail.js';
import groupListRoutes from './list.js';
import groupTreeRoutes from './tree.js';
import groupUpdateRoutes from './update.js';

/**
 * Vehicle Groups API routes - Main entry point
 * Registers all group-related sub-routes
 */
export default async function groupRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);
  // Reading is for the organisation; changing the fleet is for a manager.
  fastify.addHook('preHandler', fastify.requireManagerForWrites);

  // Register all sub-route modules
  await fastify.register(groupListRoutes);
  await fastify.register(groupTreeRoutes);
  await fastify.register(groupDetailRoutes);
  await fastify.register(groupCreateRoutes);
  await fastify.register(groupUpdateRoutes);
  await fastify.register(groupDeleteRoutes);
}

// Re-export schemas and utils for external use
export * from './schemas.js';
