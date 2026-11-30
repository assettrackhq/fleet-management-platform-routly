import type { FastifyInstance } from 'fastify';
import assignmentRoutes from './assignments.js';
import driverCreateRoutes from './create.js';
import driverDeleteRoutes from './delete.js';
import driverDetailRoutes from './detail.js';
import driverListRoutes from './list.js';
import driverUpdateRoutes from './update.js';
import driverVehiclesRoutes from './vehicles.js';

/**
 * Driver Management API routes - Main entry point
 * Registers all driver-related sub-routes
 */
export default async function driverRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);
  // Reading is for the organisation; changing the fleet is for a manager.
  fastify.addHook('preHandler', fastify.requireManagerForWrites);

  // Register all sub-route modules
  await fastify.register(driverListRoutes);
  await fastify.register(driverDetailRoutes);
  await fastify.register(driverCreateRoutes);
  await fastify.register(driverUpdateRoutes);
  await fastify.register(driverDeleteRoutes);
  await fastify.register(driverVehiclesRoutes);
  await fastify.register(assignmentRoutes);
}

// Re-export schemas for external use
export * from './schemas.js';
