import type { FastifyInstance } from 'fastify';
import { driverUpdateRoutes } from './updateDriver.js';
import { metadataUpdateRoutes } from './updateMetadata.js';

export async function updateRoutes(fastify: FastifyInstance) {
  await metadataUpdateRoutes(fastify);
  await driverUpdateRoutes(fastify);
}
