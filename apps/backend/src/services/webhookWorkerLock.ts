import type { FastifyInstance } from 'fastify';
import type { WebhookBufferConfig } from '../plugins/webhookBuffer/types.js';

/**
 * Minimal lock surface (SET key val NX PX ttl + GET + DEL). Declared so unit
 * tests can supply a fake without ioredis.
 */
export interface LockRedis {
  set(key: string, value: string, mode: 'PX', ttl: number, nx: 'NX'): Promise<'OK' | null>;
  /**
   * Required: this is the ONLY way to extend the held lock. `SET ... NX` cannot
   * do it — NX means "only if absent", and while we hold the lock the key is
   * present, so such a call is always a silent no-op.
   */
  pexpire(key: string, ttl: number): Promise<number>;
  get(key: string): Promise<string | null>;
  del(...keys: string[]): Promise<number>;
}

/**
 * The single-active-worker Redis lock: acquire, keep refreshed while held, and
 * release only if still owned. `held` is the worker's view of whether it is
 * the active consumer.
 */
export class WorkerLock {
  held = false;
  private readonly lockToken = `${process.pid}:${Math.random().toString(36).slice(2)}`;
  private lockRefreshTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly fastify: FastifyInstance,
    private readonly config: WebhookBufferConfig,
    private readonly lockRedis: LockRedis
  ) {}

  /** Try to acquire the single-active-worker lock (SET NX PX). */
  async acquire(): Promise<boolean> {
    const result = await this.lockRedis.set(
      this.config.lockKey,
      this.lockToken,
      'PX',
      this.config.lockTtlMs,
      'NX'
    );
    return result === 'OK';
  }

  /** Refresh our lock's TTL if we still own it. Best-effort. */
  private async refresh(): Promise<void> {
    try {
      const current = await this.lockRedis.get(this.config.lockKey);
      if (current !== this.lockToken) {
        // Lost the lock (expired/stolen). Drop active consumption.
        this.held = false;
        return;
      }
      await this.lockRedis.pexpire(this.config.lockKey, this.config.lockTtlMs);
    } catch (error) {
      this.fastify.log.warn({ err: error }, 'Webhook worker lock refresh failed');
    }
  }

  /** Release the lock only if we still own it (avoid deleting a peer's lock). */
  async release(): Promise<void> {
    if (!this.held) return;
    try {
      const current = await this.lockRedis.get(this.config.lockKey);
      if (current === this.lockToken) {
        await this.lockRedis.del(this.config.lockKey);
      }
    } catch (error) {
      this.fastify.log.warn({ err: error }, 'Webhook worker lock release failed');
    } finally {
      this.held = false;
    }
  }

  startRefresh(): void {
    if (this.lockRefreshTimer) return;
    const interval = Math.max(500, Math.floor(this.config.lockTtlMs / 2));
    this.lockRefreshTimer = setInterval(() => {
      void this.refresh();
    }, interval);
    // Don't keep the event loop alive solely for the refresh timer.
    this.lockRefreshTimer.unref?.();
  }

  stopRefresh(): void {
    if (this.lockRefreshTimer) {
      clearInterval(this.lockRefreshTimer);
      this.lockRefreshTimer = null;
    }
  }
}
