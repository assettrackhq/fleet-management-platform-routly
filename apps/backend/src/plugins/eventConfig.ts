import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { listenForEventConfigChanges } from '../services/events/eventConfigInvalidation.js';
import { EventConfigService } from '../services/events/index.js';

/**
 * Provides EventConfigService for dynamic event configuration. fastify-plugin
 * enforces the prisma and redis dependencies below: the cache listens on Redis
 * for event-type writes made on any instance.
 */
async function eventConfigPlugin(fastify: FastifyInstance) {
  const eventConfigService = new EventConfigService(fastify.prisma);

  // Pre-load configs at startup
  try {
    await eventConfigService.loadConfigs();
    fastify.log.info('EventConfigService loaded event configurations');
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to pre-load event configs - will load on demand');
  }

  fastify.decorate('eventConfig', eventConfigService);

  const stopListening = await listenForEventConfigChanges(fastify, eventConfigService);
  if (stopListening) fastify.addHook('onClose', stopListening);

  fastify.log.info('EventConfigService plugin registered');
}

export default fp(eventConfigPlugin, {
  name: 'eventConfig',
  fastify: '5.x',
  dependencies: ['prisma', 'redis'],
});

declare module 'fastify' {
  interface FastifyInstance {
    eventConfig: EventConfigService;
  }
}
