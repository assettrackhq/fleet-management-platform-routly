import type { LockRedis } from '../../webhookWorker.js';
import type { StreamRedis } from '../bufferQueue.js';

interface StreamEntry {
  id: string;
  fields: string[];
}

/**
 * In-memory fake of the Redis Streams + lock surface used by the webhook
 * buffer. No network, no ioredis. Models a single consumer group with a
 * pending-entries list so we can assert at-least-once / XACK semantics.
 *
 * Intentionally minimal: supports the exact subset BufferQueue + WebhookWorker
 * call (xadd, xlen, xgroup CREATE, xreadgroup GROUP ... STREAMS ... >, xack)
 * plus the SET NX PX / GET / DEL lock ops.
 */
export class FakeStreamRedis implements StreamRedis, LockRedis {
  private entries: StreamEntry[] = [];
  private seq = 0;
  private groupCreated = false;
  /** entry id -> still-pending (delivered, not yet ack'd) */
  private pending = new Set<string>();
  /** entry id -> last delivery wall-clock (ms) for XAUTOCLAIM idle checks */
  private deliveredAt = new Map<string, number>();
  /** last delivered id for the group's ">" cursor (new messages only). */
  private deliveredIds = new Set<string>();
  private locks = new Map<string, string>();

  async xadd(_key: string, ...args: (string | number)[]): Promise<string | null> {
    // args: ['MAXLEN', '~', n,]? '*', field, value, field, value, ...
    const idIndex = args.indexOf('*');
    const fields = args.slice(idIndex + 1).map(String);
    const id = `${Date.now()}-${this.seq++}`;
    this.entries.push({ id, fields });

    // Model MAXLEN trimming: Redis evicts the OLDEST entries from the stream.
    // Exact (not `~` approximate) here so tests are deterministic.
    if (args[0] === 'MAXLEN') {
      const maxLen = Number(args[args.indexOf('~') >= 0 ? 2 : 1]);
      if (Number.isFinite(maxLen) && maxLen > 0 && this.entries.length > maxLen) {
        this.entries = this.entries.slice(this.entries.length - maxLen);
      }
    }
    return id;
  }

  async xlen(): Promise<number> {
    return this.entries.length;
  }

  /**
   * Model `XINFO GROUPS <key>` — the RESP2 flat key/value array form.
   * `lag` = entries never delivered to the group; `pending` = delivered but
   * not yet acknowledged. Together these are the real unprocessed backlog,
   * which (unlike XLEN) does NOT count already-processed entries.
   */
  async xinfo(...args: (string | number)[]): Promise<unknown> {
    if (args[0] !== 'GROUPS') return [];
    if (!this.groupCreated) return [];
    const lag = this.entries.filter((e) => !this.deliveredIds.has(e.id)).length;
    return [
      [
        'name',
        'webhook-workers',
        'consumers',
        1,
        'pending',
        this.pending.size,
        'last-delivered-id',
        '0-0',
        'entries-read',
        this.deliveredIds.size,
        'lag',
        lag,
      ],
    ];
  }

  async xgroup(...args: (string | number)[]): Promise<unknown> {
    if (args[0] === 'CREATE') {
      if (this.groupCreated) {
        throw new Error('BUSYGROUP Consumer Group name already exists');
      }
      this.groupCreated = true;
      return 'OK';
    }
    return 'OK';
  }

  async xreadgroup(..._args: (string | number)[]): Promise<unknown> {
    // Deliver all not-yet-delivered entries (the ">" cursor), mark pending.
    const fresh = this.entries.filter((e) => !this.deliveredIds.has(e.id));
    if (fresh.length === 0) return null;
    const now = Date.now();
    for (const e of fresh) {
      this.deliveredIds.add(e.id);
      this.pending.add(e.id);
      this.deliveredAt.set(e.id, now);
    }
    const streamKey = String(_args[_args.indexOf('STREAMS') + 1]);
    return [[streamKey, fresh.map((e) => [e.id, e.fields])]];
  }

  async xautoclaim(...args: (string | number)[]): Promise<unknown> {
    // args: key, group, consumer, minIdleMs, start, ['COUNT', count]
    const minIdleMs = Number(args[3] ?? 0);
    const countIndex = args.indexOf('COUNT');
    const count = countIndex >= 0 ? Number(args[countIndex + 1]) : 100;
    const now = Date.now();
    const claimed: StreamEntry[] = [];
    for (const e of this.entries) {
      if (claimed.length >= count) break;
      if (!this.pending.has(e.id)) continue;
      const lastDelivery = this.deliveredAt.get(e.id) ?? 0;
      if (now - lastDelivery < minIdleMs) continue;
      claimed.push(e);
      this.deliveredAt.set(e.id, now);
    }
    if (claimed.length === 0) return ['0-0', []];
    return ['0-0', claimed.map((e) => [e.id, e.fields])];
  }

  async xack(_key: string, _group: string, ...ids: string[]): Promise<number> {
    let acked = 0;
    for (const id of ids) {
      if (this.pending.delete(id)) acked += 1;
      this.deliveredAt.delete(id);
    }
    return acked;
  }

  // --- lock surface ---

  async set(key: string, value: string, _mode: 'PX', _ttl: number, nx: 'NX'): Promise<'OK' | null> {
    if (nx === 'NX' && this.locks.has(key)) return null;
    this.locks.set(key, value);
    return 'OK';
  }

  async pexpire(key: string, _ttl: number): Promise<number> {
    return this.locks.has(key) ? 1 : 0;
  }

  async get(key: string): Promise<string | null> {
    return this.locks.get(key) ?? null;
  }

  async del(...keys: string[]): Promise<number> {
    let n = 0;
    for (const k of keys) if (this.locks.delete(k)) n += 1;
    return n;
  }

  // --- test introspection helpers ---

  /** Entry ids still pending (delivered but not ack'd). */
  pendingIds(): string[] {
    return [...this.pending];
  }

  entryCount(): number {
    return this.entries.length;
  }
}
