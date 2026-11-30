import type { FastifyInstance } from 'fastify';
import { getConfig } from '../config/env.js';
import type {
  WebhookBufferConfig,
  WebhookStreamEntry,
  WebhookStreamEnvelope,
} from '../plugins/webhookBuffer/types.js';
import { runWebhookPipeline } from './ingest/processing.js';
import { getProvider } from './telemetry-providers/index.js';
import { BufferQueue, type StreamRedis } from './webhookBuffer/bufferQueue.js';
import { orderEntriesForProcessing } from './webhookBuffer/decoderUtils.js';
import { type LockRedis, WorkerLock } from './webhookWorkerLock.js';
import { isStorageFailure, type PipelineRunner } from './webhookWorkerPipeline.js';

export type { LockRedis } from './webhookWorkerLock.js';
export type { PipelineRunner } from './webhookWorkerPipeline.js';

/**
 * In-process worker that drains the webhook ingestion buffer. Started in app.ts
 * ONLY when WEBHOOK_BUFFER_ENABLED=true; stopped via stop() from the onClose
 * graceful-shutdown hook.
 *
 * Responsibilities:
 *  - Hold a Redis SETNX lock so only ONE replica actively consumes (others
 *    idle-poll for the lock). Horizontal partitioning is a v2 refinement.
 *  - XREADGROUP BLOCK to pull bounded batches, decode + order them, run the
 *    EXACT existing pipeline (runWebhookPipeline -> normalizeMessages ->
 *    telemetry insert -> processEvents -> saveEvents), then XACK.
 *  - At-least-once: only ACK after the batch's pipeline resolves. On failure
 *    the entry stays pending and is reclaimed via XAUTOCLAIM on a later cycle.
 */
export class WebhookWorker {
  private readonly queue: BufferQueue;
  private readonly lock: WorkerLock;
  private running = false;
  private loopPromise: Promise<void> | null = null;

  constructor(
    private readonly fastify: FastifyInstance,
    private readonly config: WebhookBufferConfig,
    streamRedis: StreamRedis,
    lockRedis: LockRedis,
    private readonly runPipeline: PipelineRunner = runWebhookPipeline
  ) {
    this.queue = new BufferQueue(streamRedis, config.streamKey, config.consumerGroup);
    this.lock = new WorkerLock(fastify, config, lockRedis);
  }

  start(): void {
    getConfig();
    if (this.running) return;
    this.running = true;
    this.loopPromise = this.loop().catch((error) => {
      this.fastify.log.error({ err: error }, 'Webhook worker loop crashed');
    });
  }

  async stop(): Promise<void> {
    this.running = false;
    this.lock.stopRefresh();
    if (this.loopPromise) {
      await this.loopPromise.catch(() => undefined);
      this.loopPromise = null;
    }
    await this.lock.release();
  }

  private async loop(): Promise<void> {
    await this.queue.ensureGroup();

    while (this.running) {
      if (!this.lock.held) {
        this.lock.held = await this.lock.acquire();
        if (this.lock.held) {
          this.lock.startRefresh();
          this.fastify.log.info('Webhook worker acquired active lock');
        } else {
          // Another replica is active; idle-poll for the lock.
          await this.sleep(this.config.lockTtlMs);
          continue;
        }
      }

      try {
        await this.drainOnce();
      } catch (error) {
        this.fastify.log.error({ err: error }, 'Webhook worker drain iteration failed');
        // Brief backoff so a persistent error (e.g. Redis blip) doesn't spin.
        await this.sleep(this.config.blockMs);
      }
    }
  }

  /** One read cycle: reclaim stuck pending entries, read new ones, ack. */
  async drainOnce(): Promise<number> {
    // Reclaim delivered-but-unacked entries first: XREADGROUP '>' never
    // returns them, so without this a failed batch would sit in the PEL
    // forever. Best-effort: a reclaim failure must not block fresh entries.
    let reclaimed: Array<{ id: string; envelope: WebhookStreamEnvelope | null }> = [];
    try {
      reclaimed = await this.queue.reclaimPending(
        this.config.consumerName,
        this.config.readBatchSize,
        this.config.reclaimMinIdleMs
      );
    } catch (error) {
      this.fastify.log.warn(
        { err: error },
        'Webhook pending reclaim failed; reading new entries only'
      );
    }
    const fresh = await this.queue.readNew(
      this.config.consumerName,
      this.config.readBatchSize,
      this.config.blockMs
    );
    const seen = new Set(reclaimed.map((e) => e.id));
    const decoded = [...reclaimed, ...fresh.filter((e) => !seen.has(e.id))];
    if (decoded.length === 0) return 0;

    const valid: WebhookStreamEntry[] = [];
    const poisonIds: string[] = [];
    for (const entry of decoded) {
      if (entry.envelope) {
        valid.push({ id: entry.id, envelope: entry.envelope });
      } else {
        // Undecodable entry: ACK + drop so it doesn't redeliver forever.
        poisonIds.push(entry.id);
      }
    }
    if (poisonIds.length > 0) {
      this.fastify.log.warn({ count: poisonIds.length }, 'Dropping undecodable webhook entries');
      await this.queue.ack(poisonIds);
    }

    const ordered = orderEntriesForProcessing(valid);
    let processed = 0;

    for (const entry of ordered) {
      const provider = getProvider(entry.envelope.provider);
      if (!provider) {
        // Unknown provider can never succeed; drop it.
        this.fastify.log.warn(
          { provider: entry.envelope.provider, id: entry.id },
          'Dropping webhook entry for unknown provider'
        );
        await this.queue.ack([entry.id]);
        continue;
      }

      try {
        // EXACT same pipeline the synchronous webhook route runs. Idempotency
        // is provided by the store's insert-time dedup + event id dedupe inside
        // saveEvents, so a redelivered batch is safe.
        const result = await this.runPipeline(this.fastify, provider, entry.envelope.messages);
        // The pipeline swallows telemetry/event storage failures into
        // `storageErrors` instead of throwing (the sync route maps them to a
        // 500 so the provider retries). A resolved result with storageErrors
        // must NOT be ACKed here either — otherwise a ClickHouse outage turns
        // into silent permanent loss. Throw so the entry stays pending for
        // reclaim/redelivery like any other pipeline failure.
        if (isStorageFailure(result)) {
          throw new Error(`Webhook batch storage failed (${result.storageErrors} storage errors)`);
        }
        // ACK only after success -> at-least-once delivery.
        await this.queue.ack([entry.id]);
        processed += 1;
      } catch (error) {
        // Leave pending for redelivery; do NOT ack.
        this.fastify.log.error(
          { error, id: entry.id, messageId: entry.envelope.messageId },
          'Webhook batch processing failed; left pending for redelivery'
        );
      }
    }

    return processed;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      timer.unref?.();
    });
  }
}

/** Factory: build a worker from a Fastify instance + resolved config. */
export function createWebhookWorker(
  fastify: FastifyInstance,
  config: WebhookBufferConfig
): WebhookWorker {
  return new WebhookWorker(
    fastify,
    config,
    fastify.redis as unknown as StreamRedis,
    fastify.redis as unknown as LockRedis
  );
}
