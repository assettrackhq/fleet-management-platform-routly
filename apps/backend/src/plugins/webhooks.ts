import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { config } from '../config/env.js';
import { WebhookDispatcher, WebhookSweeper } from '../services/webhooks/index.js';

/**
 * Outbound (customer-facing) webhooks plugin.
 *
 * Decorates the app with a shared WebhookDispatcher (used by the saveEvents
 * dispatch hook and the test endpoint) and a WebhookSweeper that periodically
 * re-attempts due retries. The sweeper is started on `onReady` and stopped on
 * `onClose` so shutdown stays clean (clearInterval).
 *
 * Requires prisma (and optionally redis) to be registered first.
 */
async function webhooksPlugin(fastify: FastifyInstance) {
  if (!fastify.prisma) {
    throw new Error('Webhooks plugin requires the prisma plugin to be registered first');
  }

  const dispatcher = new WebhookDispatcher({
    prisma: fastify.prisma,
    log: fastify.log,
    config: {
      requestTimeoutMs: config.WEBHOOK_TIMEOUT_MS,
      maxAttempts: config.WEBHOOK_MAX_ATTEMPTS,
      backoffCapMinutes: config.WEBHOOK_BACKOFF_CAP_MINUTES,
    },
  });

  const sweeper = new WebhookSweeper(fastify.prisma, fastify.log, dispatcher, {
    intervalMs: config.WEBHOOK_SWEEP_INTERVAL_MS,
    batchSize: config.WEBHOOK_SWEEP_BATCH_SIZE,
  });

  fastify.decorate('webhookDispatcher', dispatcher);
  fastify.decorate('webhookSweeper', sweeper);

  const sweeperEnabled = config.WEBHOOK_SWEEPER_ENABLED && config.NODE_ENV !== 'test';

  fastify.addHook('onReady', async () => {
    if (sweeperEnabled) sweeper.start();
  });

  fastify.addHook('onClose', async () => {
    sweeper.stop();
  });

  fastify.log.info('Webhooks plugin registered');
}

export default fp(webhooksPlugin, {
  name: 'webhooks',
  fastify: '5.x',
  dependencies: ['prisma'],
});

declare module 'fastify' {
  interface FastifyInstance {
    webhookDispatcher: WebhookDispatcher;
    webhookSweeper: WebhookSweeper;
  }
}
