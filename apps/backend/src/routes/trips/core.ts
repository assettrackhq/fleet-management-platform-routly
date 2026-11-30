import type { FastifyInstance } from 'fastify';
import { detailRoutes } from './detail.js';
import { geocodeRoutes } from './geocode.js';
import { listRoutes } from './list.js';
import { neighbourRoutes } from './neighbours.js';
import { scoreRoutes } from './score.js';
import { updateRoutes } from './update.js';

/**
 * Trip Logbook API routes
 * Combines all trip-related routes into a single plugin
 */
export default async function tripRoutes(fastify: FastifyInstance) {
  await fastify.register(listRoutes);
  await fastify.register(detailRoutes);
  await fastify.register(neighbourRoutes);
  await fastify.register(updateRoutes);
  await fastify.register(geocodeRoutes);
  await fastify.register(scoreRoutes);
}

// Re-export for backwards compatibility
