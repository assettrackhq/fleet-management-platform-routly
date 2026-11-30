import type { WebhookStreamEnvelope } from '../../plugins/webhookBuffer/types.js';
import { findGroupInfo, parseAutoClaimResult, parseReadGroupResult } from './bufferParsers.js';
import { serializeEnvelope } from './decoderUtils.js';

/**
 * Minimal subset of the Redis Streams API the buffer needs. Declared as an
 * interface so unit tests can pass a fully in-memory fake (no ioredis, no
 * network) and the worker/queue code stays identical in tests and prod.
 */
export interface StreamRedis {
  xadd(key: string, ...args: (string | number)[]): Promise<string | null>;
  xlen(key: string): Promise<number>;
  xgroup(...args: (string | number)[]): Promise<unknown>;
  xreadgroup(...args: (string | number)[]): Promise<unknown>;
  xautoclaim(...args: (string | number)[]): Promise<unknown>;
  xack(key: string, group: string, ...ids: string[]): Promise<number>;
  xinfo(...args: (string | number)[]): Promise<unknown>;
}

/**
 * BufferQueue is a thin, fully-typed wrapper around the handful of Redis
 * Stream commands the ingestion buffer uses. It is the ONLY place raw stream
 * commands are issued, so the typing/casting is contained here.
 */
export class BufferQueue {
  constructor(
    private readonly redis: StreamRedis,
    private readonly streamKey: string,
    private readonly consumerGroup: string,
    /**
     * Hard ceiling on retained stream entries, applied by Redis at XADD time
     * (`MAXLEN ~`). 0 disables capping. See {@link append}.
     */
    private readonly maxLen: number = 0
  ) {}

  /**
   * Append one batch envelope. Returns the Redis entry id.
   *
   * Capped with `MAXLEN ~ maxLen` so the stream cannot grow without bound:
   * XACK only clears the consumer group's pending list, it does NOT remove
   * entries from the stream, so without this the stream would retain every
   * batch ever ingested until Redis ran out of memory. The `~` (approximate)
   * form lets Redis trim on node boundaries, which is far cheaper than exact
   * trimming and is the recommended production setting.
   */
  async append(envelope: WebhookStreamEnvelope): Promise<string | null> {
    const [field, value] = serializeEnvelope(envelope);
    if (this.maxLen > 0) {
      return this.redis.xadd(this.streamKey, 'MAXLEN', '~', this.maxLen, '*', field, value);
    }
    return this.redis.xadd(this.streamKey, '*', field, value);
  }

  /**
   * Total retained stream entries (XLEN).
   *
   * NOTE: this is NOT the queue depth — it counts entries still retained by the
   * stream, including ones already processed and acknowledged. Use
   * {@link backlog} for back-pressure decisions.
   */
  async length(): Promise<number> {
    return this.redis.xlen(this.streamKey);
  }

  /**
   * Unprocessed backlog for this consumer group: entries never delivered
   * (`lag`) plus entries delivered but not yet acknowledged (`pending`).
   *
   * This — not XLEN — is the meaningful back-pressure signal. XLEN counts every
   * retained entry including fully processed ones, so a drained queue can still
   * report a huge XLEN and would falsely trip the capacity check forever.
   *
   * Falls back to XLEN when the group is missing or the server predates the
   * `lag` field (Redis < 7.0), which is the previous, more conservative behavior.
   */
  async backlog(): Promise<number> {
    try {
      const groups = await this.redis.xinfo('GROUPS', this.streamKey);
      const info = findGroupInfo(groups, this.consumerGroup);
      if (!info) return 0; // group not created yet -> nothing queued for it
      const { lag, pending } = info;
      if (lag === null) return this.redis.xlen(this.streamKey);
      return lag + pending;
    } catch {
      return this.redis.xlen(this.streamKey);
    }
  }

  /**
   * Ensure the consumer group exists. Idempotent: a BUSYGROUP error (group
   * already created) is swallowed. MKSTREAM creates the stream if absent so
   * the worker can start before any message arrives.
   */
  async ensureGroup(): Promise<void> {
    try {
      await this.redis.xgroup('CREATE', this.streamKey, this.consumerGroup, '$', 'MKSTREAM');
    } catch (error) {
      const message = (error as Error)?.message ?? '';
      if (!message.includes('BUSYGROUP')) {
        throw error;
      }
    }
  }

  /**
   * Read up to `count` new (never-delivered) entries for this consumer,
   * blocking up to `blockMs`. Returns decoded entries (poison entries surface
   * with a null envelope so the caller can drop them).
   */
  async readNew(
    consumerName: string,
    count: number,
    blockMs: number
  ): Promise<Array<{ id: string; envelope: WebhookStreamEnvelope | null }>> {
    const result = await this.redis.xreadgroup(
      'GROUP',
      this.consumerGroup,
      consumerName,
      'COUNT',
      count,
      'BLOCK',
      blockMs,
      'STREAMS',
      this.streamKey,
      '>'
    );
    return parseReadGroupResult(result, this.streamKey);
  }

  /** Acknowledge processed entries so they leave the pending list. */
  async ack(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    return this.redis.xack(this.streamKey, this.consumerGroup, ...ids);
  }

  /**
   * Reclaim entries stuck in the consumer-group pending list (delivered but
   * never acknowledged, e.g. after a pipeline failure) via XAUTOCLAIM so a
   * later drainOnce can retry them. XREADGROUP '>' alone never returns these.
   */
  async reclaimPending(
    consumerName: string,
    count: number,
    minIdleMs: number
  ): Promise<Array<{ id: string; envelope: WebhookStreamEnvelope | null }>> {
    const result = await this.redis.xautoclaim(
      this.streamKey,
      this.consumerGroup,
      consumerName,
      minIdleMs,
      '0-0',
      'COUNT',
      count
    );
    return parseAutoClaimResult(result);
  }
}
