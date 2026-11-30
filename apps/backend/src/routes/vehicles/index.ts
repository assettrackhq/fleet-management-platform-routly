import type { FastifyInstance } from 'fastify';
import crudRoutes from './crud/index.js';
import vehicleDataRoutes from './data/index.js';
import deviceRoutes from './device.js';
import driverRoutes from './driver.js';
import getByIdRoutes from './getById.js';
import listRoutes from './list.js';
import neighbourRoutes from './neighbours.js';
import sensorRoutes from './sensors.js';
import summaryRoutes from './summary.js';
import trackRoutes from './track.js';
import unitSensorRoutes from './unitSensors/index.js';

/**
 * Vehicle API routes - Main entry point
 * Registers all vehicle-related sub-routes
 */
export default async function vehicleRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);
  // Reading is for the organisation; changing the fleet is for a manager.
  fastify.addHook('preHandler', fastify.requireManagerForWrites);

  // Register all sub-route modules
  await fastify.register(summaryRoutes);
  await fastify.register(listRoutes);
  await fastify.register(getByIdRoutes);
  await fastify.register(neighbourRoutes);
  await fastify.register(crudRoutes);
  await fastify.register(trackRoutes);
  await fastify.register(vehicleDataRoutes);
  await fastify.register(sensorRoutes);
  await fastify.register(unitSensorRoutes);
  await fastify.register(deviceRoutes);
  await fastify.register(driverRoutes);
}

export * from './helpers.js';
// Re-export schemas and helpers for external use
export * from './schemas.js';
