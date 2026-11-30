import { randomUUID } from 'node:crypto';
import os from 'node:os';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { config as envConfig } from '../../config/env.js';
import type { RawMessage } from '../../services/telemetry-providers/types.js';
import { BufferQueue, type StreamRedis } from '../../services/webhookBuffer/bufferQueue.js';
import type { WebhookBuffer, WebhookBufferConfig } from './types.js';

export type { WebhookBufferConfig } from './types.js';

/**
 * Resolve buffer config from env ONCE. WEBHOOK_BUFFER_ENABLED must be exactly
 * 'true' to enable; anything else (including unset) leaves the buffer OFF.
 */
export function resolveWebhookBufferConfig(): WebhookBufferConfig {
  return {
    enabled: envConfig.WEBHOOK_BUFFER_ENABLED,
    streamKey: envConfig.WEBHOOK_BUFFER_STREAM,
    consumerGroup: envConfig.WEBHOOK_BUFFER_GROUP,
    consumerName: envConfig.WEBHOOK_BUFFER_CONSUMER || `${os.hostname()}:${process.pid}`,
    lockKey: envConfig.WEBHOOK_BUFFER_LOCK_KEY,
    lockTtlMs: envConfig.WEBHOOK_BUFFER_LOCK_TTL_MS,
    readBatchSize: envConfig.WEBHOOK_BUFFER_READ_BATCH,
    blockMs: envConfig.WEBHOOK_BUFFER_BLOCK_MS,
    reclaimMinIdleMs: envConfig.WEBHOOK_BUFFER_RECLAIM_MIN_IDLE_MS,
    maxStreamLength: envConfig.WEBHOOK_BUFFER_MAX_STREAM_LENGTH,
  };
}

async function webhookBufferPlugin(fastify: FastifyInstance): Promise<void> {
  const config = resolveWebhookBufferConfig();

  // INERT when disabled: do not decorate, do not touch Redis. The webhook route
  // checks `fastify.webhookBuffer` (undefined here) and stays fully synchronous.
  if (!config.enabled) {
    fastify.log.info('Webhook ingestion buffer disabled (WEBHOOK_BUFFER_ENABLED!=true)');
    return;
  }

  const queue = new BufferQueue(
    fastify.redis as unknown as StreamRedis,
    config.streamKey,
    config.consumerGroup,
    config.maxStreamLength
  );

  // Create the consumer group eagerly so the worker can attach immediately.
  await queue.ensureGroup();

  const buffer: WebhookBuffer = {
    config,
    async enqueue(provider: string, messages: RawMessage[]) {
      if (config.maxStreamLength > 0) {
        // Back-pressure on the UNPROCESSED backlog, not XLEN: the stream retains
        // acknowledged entries too (XACK does not delete them), so XLEN grows
        // monotonically and would permanently reject every batch once it passed
        // the ceiling — even with the worker fully caught up.
        const depth = await queue.backlog();
        if (depth >= config.maxStreamLength) {
          fastify.log.warn(
            { depth, max: config.maxStreamLength },
            'Webhook buffer at capacity, rejecting batch'
          );
          return { rejected: true };
        }
      }
      const messageId = randomUUID();
      await queue.append({
        messageId,
        provider,
        receivedAt: Date.now(),
        messages,
      });
      return { queued: messages.length, messageId };
    },
    async depth() {
      return queue.backlog();
    },
  };

  fastify.decorate('webhookBuffer', buffer);
  fastify.log.info(
    { stream: config.streamKey, group: config.consumerGroup },
    'Webhook ingestion buffer enabled'
  );
}

export default fp(webhookBufferPlugin, {
  name: 'webhookBuffer',
  fastify: '5.x',
  dependencies: ['redis'],
});
