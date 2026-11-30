import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { AnalysisProfileService } from '../services/analysis-config/index.js';

/**
 * Resolves the configured analysis profiles for the ingest path.
 *
 * Sits beside eventConfig and geofenceConfig because it answers the same kind
 * of question — what has this fleet configured — and is consumed the same way,
 * prefetched per batch rather than per message.
 */
async function analysisProfilePlugin(fastify: FastifyInstance) {
  if (!fastify.prisma) {
    throw new Error('AnalysisProfile plugin requires prisma plugin to be registered first');
  }

  fastify.decorate('analysisProfile', new AnalysisProfileService(fastify.prisma, fastify.cache));
  fastify.log.info('AnalysisProfileService plugin registered');
}

export default fp(analysisProfilePlugin, {
  name: 'analysisProfile',
  fastify: '5.x',
  dependencies: ['prisma'],
});

declare module 'fastify' {
  interface FastifyInstance {
    analysisProfile: AnalysisProfileService;
  }
}
