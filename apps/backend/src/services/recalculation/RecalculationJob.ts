import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { type RedisLike, refreshIfHeld, releaseIfHeld } from './lock.js';
import { CHUNK_MS, runChunks } from './runChunks.js';
import type { RecalcModule, RecalcStatus, StartResult } from './types.js';

export type { RecalcModule, RecalcStatus } from './types.js';

/**
 * Running a unit's detection again over a past period after its settings
 * changed: fills and drains (#114), trips (#115). Never inline in the request:
 * the request claims the organisation's slot and returns, and the work runs
 * in the background in six-hour chunks — each one read, detected and written
 * on its own — so a week of ten-second telemetry never sits in memory at once
 * and never holds a request open. One job per module and organisation at a
 * time, under a Redis lock.
 */

/** Raw telemetry is kept a week; a longer period would replace events with nothing. */
export const MAX_RECALC_DAYS = 7;
/** Rows per read; a chunk of a one-second tracker holds 21,600, so it is read in pages. */
const CHUNK_ROW_LIMIT = 10_000;
/** Refreshed every chunk, so a crashed holder frees the slot within minutes. */
const LOCK_SECONDS = 5 * 60;
const STATUS_SECONDS = 24 * 60 * 60;

export class RecalculationJob {
  /** In-process fallback when Redis is absent: a single instance is still one job at a time. */
  private static readonly local = new Map<string, string>();
  private static readonly localStatus = new Map<string, RecalcStatus>();
  /** The person behind each running job; the job runs in this process, so memory will do. */
  private static readonly actors = new Map<string, string>();

  constructor(
    private readonly fastify: FastifyInstance,
    private readonly module: RecalcModule,
    private readonly rowLimit = CHUNK_ROW_LIMIT
  ) {}

  private get redis(): RedisLike | undefined {
    return (this.fastify as unknown as { redis?: RedisLike }).redis;
  }

  private lockKey(orgId: string) {
    return `routly:${this.module.key}-recalc:lock:${orgId}`;
  }

  private statusKey(orgId: string) {
    return `routly:${this.module.key}-recalc:status:${orgId}`;
  }

  async status(organizationId: string): Promise<RecalcStatus | null> {
    if (!this.redis)
      return RecalculationJob.localStatus.get(this.statusKey(organizationId)) ?? null;
    const raw = await this.redis.get(this.statusKey(organizationId));
    if (!raw) return null;
    const status = JSON.parse(raw) as RecalcStatus;
    // Running with nobody holding the slot: the process that ran it is gone.
    if (status.state === 'running' && !(await this.redis.get(this.lockKey(organizationId)))) {
      return { ...status, state: 'failed', error: 'Interrupted before it finished' };
    }
    return status;
  }

  /** Claims the organisation's slot and schedules the job; never runs it here. */
  async start(
    organizationId: string,
    vehicleId: string,
    from: Date,
    to: Date,
    actorId?: string
  ): Promise<StartResult> {
    const jobId = randomUUID();
    if (!(await this.claim(organizationId, jobId))) {
      return { started: false, reason: 'busy', status: await this.status(organizationId) };
    }
    const status: RecalcStatus = {
      jobId,
      vehicleId,
      from: from.toISOString(),
      to: to.toISOString(),
      state: 'running',
      chunksDone: 0,
      chunksTotal: Math.ceil((to.getTime() - from.getTime()) / CHUNK_MS),
      eventsAdded: 0,
      eventsRemoved: 0,
      startedAt: new Date().toISOString(),
    };
    await this.save(organizationId, status);
    if (actorId) RecalculationJob.actors.set(jobId, actorId);
    setImmediate(() => {
      void this.run(organizationId, status);
    });
    return { started: true, status };
  }

  /** The job itself. Exposed so a test can await it rather than poll. */
  async run(organizationId: string, status: RecalcStatus): Promise<RecalcStatus> {
    try {
      await runChunks(
        this.fastify,
        this.module,
        this.rowLimit,
        organizationId,
        RecalculationJob.actors.get(status.jobId) ?? null,
        status,
        async () => {
          await this.save(organizationId, status);
          await this.refreshLock(organizationId, status.jobId);
        }
      );
      status.state = 'done';
    } catch (error) {
      status.state = 'failed';
      status.error = error instanceof Error ? error.message : String(error);
      this.fastify.log.error(
        { err: error, organizationId, module: this.module.key },
        'Recalculation failed'
      );
    }
    RecalculationJob.actors.delete(status.jobId);
    status.finishedAt = new Date().toISOString();
    await this.save(organizationId, status);
    await this.release(organizationId, status.jobId);
    return status;
  }

  /** Extends the slot after each chunk, only while this job still holds it. */
  private async refreshLock(organizationId: string, jobId: string) {
    if (this.redis)
      await refreshIfHeld(this.redis, this.lockKey(organizationId), jobId, LOCK_SECONDS);
  }

  private async claim(organizationId: string, jobId: string): Promise<boolean> {
    const key = this.lockKey(organizationId);
    if (!this.redis) {
      if (RecalculationJob.local.has(key)) return false;
      RecalculationJob.local.set(key, jobId);
      return true;
    }
    const ok = await this.redis.set(key, jobId, 'EX', LOCK_SECONDS, 'NX');
    return ok === 'OK';
  }

  /** Only the holder releases, so a job that outlived its lock cannot free a newer one's. */
  private async release(organizationId: string, jobId: string): Promise<void> {
    const key = this.lockKey(organizationId);
    if (!this.redis) {
      if (RecalculationJob.local.get(key) === jobId) RecalculationJob.local.delete(key);
      return;
    }
    await releaseIfHeld(this.redis, key, jobId);
  }

  private async save(organizationId: string, status: RecalcStatus): Promise<void> {
    const key = this.statusKey(organizationId);
    if (!this.redis) {
      RecalculationJob.localStatus.set(key, { ...status });
      return;
    }
    await this.redis.set(key, JSON.stringify(status), 'EX', STATUS_SECONDS);
  }
}
