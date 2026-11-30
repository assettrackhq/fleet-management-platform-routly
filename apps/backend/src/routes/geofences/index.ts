import type { FastifyInstance } from 'fastify';
import checkPointRoutes from './checkPoint.js';
import crudRoutes from './crud.js';
import deleteRoutes from './delete.js';
import eventsRoutes from './events.js';
import getByIdRoutes from './getById.js';
import groupRoutes from './groups.js';
import listRoutes from './list.js';

/**
 * Geofence API routes - Main entry point
 * Registers all geofence-related sub-routes
 */
export default async function geofenceRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);
  // Reading is for the organisation; changing the fleet is for a manager.
  fastify.addHook('preHandler', fastify.requireManagerForWrites);

  // Register all sub-route modules
  // Note: Order matters - groups must be registered before getById
  // to avoid route conflicts with /v1/geofences/:id matching "groups"
  await fastify.register(groupRoutes);
  await fastify.register(checkPointRoutes);
  await fastify.register(listRoutes);
  await fastify.register(getByIdRoutes);
  await fastify.register(crudRoutes);
  await fastify.register(deleteRoutes);
  await fastify.register(eventsRoutes);
}

export * from './helpers.js';
// Re-export schemas, helpers, and types for external use
export * from './schemas.js';
export * from './types.js';
