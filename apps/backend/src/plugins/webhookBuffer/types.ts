import type { RawMessage } from '../../services/telemetry-providers/types.js';

/**
 * Webhook ingestion buffer configuration, resolved once at startup.
 *
 * The buffer decouples webhook receipt from the synchronous processing
 * pipeline. It is OFF by default (WEBHOOK_BUFFER_ENABLED !== 'true'); when off
 * the buffer plugin is fully inert and the webhook route runs synchronously
 * exactly as before.
 */
export interface WebhookBufferConfig {
  /** Master switch. When false the buffer + worker do nothing. */
  enabled: boolean;
  /** Redis Stream key that raw webhook batches are appended to. */
  streamKey: string;
  /** Consumer group name used by the worker(s). */
  consumerGroup: string;
  /** Per-replica consumer name within the group. */
  consumerName: string;
  /** Distributed single-active-worker lock key. */
  lockKey: string;
  /** Lock TTL (ms). Refreshed at roughly half this interval while held. */
  lockTtlMs: number;
  /** Max entries read per XREADGROUP call (bounded read batch). */
  readBatchSize: number;
  /** XREADGROUP BLOCK timeout (ms). */
  blockMs: number;
  /**
   * How long an entry must sit unacknowledged before another consumer may
   * XAUTOCLAIM it (ms).
   *
   * Deliberately not `blockMs`: that is how long a read waits for new entries,
   * which says nothing about how long a batch takes to process. Reusing it
   * meant a second replica could steal a batch the first was still working on
   * five seconds in. This is the "assume that consumer is gone" threshold, so
   * it has to exceed the slowest realistic batch.
   */
  reclaimMinIdleMs: number;
  /**
   * Dual-purpose ceiling. 0 disables both behaviors.
   *
   * 1. Hard cap on retained stream entries, applied by Redis at XADD time
   *    (`MAXLEN ~`). XACK does not delete entries, so without this the stream
   *    would retain every batch ever ingested.
   * 2. Back-pressure threshold: when the UNPROCESSED backlog (undelivered +
   *    unacknowledged) reaches it, the webhook route rejects with 503 instead
   *    of enqueueing more.
   */
  maxStreamLength: number;
}

/**
 * Envelope appended to the stream for one received webhook batch. The raw
 * provider messages are serialized verbatim so the worker can run the EXACT
 * same pipeline functions the synchronous path runs.
 */
export interface WebhookStreamEnvelope {
  /** Stable id for the batch, used for idempotency/diagnostics. */
  messageId: string;
  /** Provider id (e.g. 'flespi', 'generic'). */
  provider: string;
  /** Wall-clock receipt time (ms epoch). */
  receivedAt: number;
  /** Raw provider messages exactly as parsed from the request body. */
  messages: RawMessage[];
}

/**
 * A single entry read back from the stream: the Redis entry id plus the
 * decoded envelope. The entry id is what gets XACK'd after successful
 * processing.
 */
export interface WebhookStreamEntry {
  /** Redis stream entry id (e.g. '1700000000000-0'). */
  id: string;
  envelope: WebhookStreamEnvelope;
}

/** Public surface decorated onto Fastify when the buffer plugin registers. */
export interface WebhookBuffer {
  config: WebhookBufferConfig;
  /**
   * Append a raw provider batch to the stream. Returns the queued message
   * count, or { rejected: true } when back-pressure (maxStreamLength) trips.
   */
  enqueue(
    provider: string,
    messages: RawMessage[]
  ): Promise<{ queued: number; messageId: string } | { rejected: true }>;
  /**
   * Current unprocessed backlog (undelivered + unacknowledged entries), for
   * metrics/health. NOT the retained stream length — see BufferQueue.backlog().
   */
  depth(): Promise<number>;
}

declare module 'fastify' {
  interface FastifyInstance {
    webhookBuffer?: WebhookBuffer;
  }
}
