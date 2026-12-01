import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { GeofenceConfigLoader } from '../services/calculators/GeofenceConfigLoader.js';

/**
 * GeofenceConfigLoader plugin.
 *
 * Registers ONE long-lived GeofenceConfigLoader so its 60s in-process cache
 * persists across webhook requests (instantiating it per request would mean
 * the cache never survives). Invalidate via clearCache() on
 * geofence mutations. Requires the prisma plugin first.
 */
async function geofenceConfigPlugin(fastify: FastifyInstance) {
  if (!fastify.prisma) {
    throw new Error('geofenceConfig plugin requires prisma plugin to be registered first');
  }
  fastify.decorate('geofenceConfig', new GeofenceConfigLoader(fastify.prisma));
  fastify.log.info('GeofenceConfigLoader plugin registered');
}

export default fp(geofenceConfigPlugin, {
  name: 'geofenceConfig',
  fastify: '5.x',
  dependencies: ['prisma'],
});

declare module 'fastify' {
  interface FastifyInstance {
    geofenceConfig: GeofenceConfigLoader;
  }
}
