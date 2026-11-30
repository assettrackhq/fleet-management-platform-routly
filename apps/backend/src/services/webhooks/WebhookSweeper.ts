import { Prisma, type PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import { loadTripEnds } from '../trips/tripEnd.js';
import type { DeliverableSubscription, WebhookEventPayload } from './types.js';
import type { WebhookDispatcher } from './WebhookDispatcher.js';

/** How long a claimed row stays out of every other sweeper's reach, unless its attempt reschedules it. */
const LEASE_SECONDS = 300;

export interface SweeperConfig {
  /** How often to scan for due retries, in ms (default 30_000). */
  intervalMs: number;
  /** Max deliveries processed per tick (default 50). */
  batchSize: number;
}

const DEFAULT_SWEEPER_CONFIG: SweeperConfig = {
  intervalMs: 30_000,
  batchSize: 50,
};

/**
 * In-process periodic worker that re-attempts due webhook deliveries.
 *
 * Each tick selects PENDING/FAILED deliveries whose nextRetryAt has elapsed
 * (indexed on [status, nextRetryAt]) and re-runs them through the dispatcher.
 * Single-process is fine for v1; when Redis is available a short SET NX lock
 * guards each tick so multiple replicas don't double-send. Degrades gracefully
 * (runs unlocked) when Redis is absent.
 */
export class WebhookSweeper {
  private readonly prisma: PrismaClient;
  private readonly log: FastifyBaseLogger;
  private readonly dispatcher: WebhookDispatcher;
  private readonly config: SweeperConfig;

  private intervalId: ReturnType<typeof setInterval> | null = null;
  private isSweeping = false;

  constructor(
    prisma: PrismaClient,
    log: FastifyBaseLogger,
    dispatcher: WebhookDispatcher,
    config?: Partial<SweeperConfig>
  ) {
    this.prisma = prisma;
    this.log = log;
    this.dispatcher = dispatcher;
    this.config = { ...DEFAULT_SWEEPER_CONFIG, ...config };
  }

  start(): void {
    if (this.intervalId) return;
    this.intervalId = setInterval(() => void this.tick(), this.config.intervalMs);
    // Don't keep the event loop alive solely for the sweeper.
    this.intervalId.unref?.();
    this.log.info({ intervalMs: this.config.intervalMs }, 'Webhook retry sweeper started');
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      this.log.info('Webhook retry sweeper stopped');
    }
  }

  /** Run one sweep tick. Exposed for tests. Never throws. */
  async tick(): Promise<number> {
    if (this.isSweeping) return 0;
    this.isSweeping = true;

    try {
      return await this.processDue();
    } catch (error) {
      this.log.error({ err: error }, 'Webhook sweep tick failed');
      return 0;
    } finally {
      this.isSweeping = false;
    }
  }

  private async processDue(): Promise<number> {
    // The outbox claim: due rows, including those with nextRetryAt = NULL (a
    // PENDING row whose immediate attempt was lost to a restart; `NULL <= now`
    // is never true in SQL, so it needs its own branch). `FOR UPDATE SKIP
    // LOCKED` lets every replica claim a different batch without a lock of its
    // own, and pushing nextRetryAt out is the lease: a crash mid-attempt makes
    // the row due again in five minutes, and an attempt reschedules it itself.
    // DELIVERED and DEADLETTER rows are excluded, so a delivered row is never
    // reattempted.
    const claimed = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      UPDATE "webhook_delivery"
      SET "next_retry_at" = now() + make_interval(secs => ${LEASE_SECONDS})
      WHERE "id" IN (
        SELECT "id" FROM "webhook_delivery"
        WHERE "status" IN ('PENDING', 'FAILED')
          AND ("next_retry_at" IS NULL OR "next_retry_at" <= now())
        ORDER BY "next_retry_at" ASC NULLS FIRST
        LIMIT ${this.config.batchSize}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id"
    `);
    if (claimed.length === 0) return 0;
    const due = await this.prisma.webhookDelivery.findMany({
      where: { id: { in: claimed.map((row) => row.id) } },
      include: {
        subscription: {
          select: {
            id: true,
            organizationId: true,
            url: true,
            secret: true,
            headers: true,
            isEnabled: true,
          },
        },
      },
    });

    if (due.length === 0) return 0;

    // Resolve the originating events to rebuild payloads.
    const eventIds = [...new Set(due.flatMap((d) => (d.eventId ? [d.eventId] : [])))];
    const activityIds = [...new Set(due.flatMap((d) => (d.activityId ? [d.activityId] : [])))];
    const events = await this.prisma.event.findMany({
      where: { id: { in: eventIds } },
      select: { id: true, vehicleId: true, type: true, timestamp: true, data: true },
    });
    const eventById = new Map<string, Omit<(typeof events)[number], 'data'> & { data: unknown }>(
      events.map((e) => [e.id, e])
    );
    for (const trip of await loadTripEnds(this.prisma, activityIds)) eventById.set(trip.id, trip);

    let processed = 0;
    const orphaned: string[] = [];
    for (const delivery of due) {
      const sub = delivery.subscription;
      if (!sub.isEnabled) continue; // skip disabled subscriptions (left for manual cleanup)

      const event = eventById.get(delivery.eventId ?? delivery.activityId ?? '');
      if (!event) {
        // Source event was pruned; nothing to deliver — dead-letter it.
        orphaned.push(delivery.id);
        continue;
      }

      const payload: WebhookEventPayload = {
        id: event.id,
        type: event.type,
        vehicleId: event.vehicleId,
        timestamp: event.timestamp.toISOString(),
        data: (event.data as Record<string, unknown>) ?? {},
        organizationId: sub.organizationId,
      };
      const deliverable: DeliverableSubscription = {
        id: sub.id,
        organizationId: sub.organizationId,
        url: sub.url,
        secret: sub.secret,
        headers: toHeaders(sub.headers),
      };

      await this.dispatcher.attemptDelivery(
        delivery.id,
        deliverable,
        payload,
        delivery.attemptCount
      );
      processed += 1;
    }

    if (orphaned.length > 0) {
      await this.prisma.webhookDelivery.updateMany({
        where: { id: { in: orphaned } },
        data: {
          status: 'DEADLETTER',
          failureReason: 'Source event or trip no longer exists',
          nextRetryAt: null,
        },
      });
    }

    if (processed > 0) this.log.debug({ processed }, 'Webhook sweep re-attempted deliveries');
    return processed;
  }
}

function toHeaders(value: unknown): Record<string, string> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, string>)
    : {};
}
