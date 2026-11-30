import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { config } from '../config/env.js';

/**
 * Ingest freshness — the signal that tells you telemetry stopped arriving.
 *
 * The counters in `metrics.ts` say how much has been ingested; none of them say
 * when the last message landed, so a fleet that goes completely silent looks
 * identical to one that is idle. A deleted DNS record can cut every device off
 * while the backend stays healthy, `/health/ready` stays green, and nothing
 * anywhere goes red. This plugin is the missing signal.
 *
 * The timestamp lives in Redis so it survives a backend restart. Without it a
 * crash-looping container would look permanently "fresh" the moment it came up.
 */

type IngestState = 'ok' | 'stale' | 'unknown';

export interface IngestStatus {
  /** `unknown` = nothing received yet and the process is still inside its grace period. */
  state: IngestState;
  lastMessageAt: string | null;
  secondsSinceLastMessage: number | null;
  thresholdSeconds: number;
  /** Messages this process has seen stored, for spotting a restart loop. */
  storedSinceStart: number;
}

interface IngestHealth {
  /** Call after a batch is persisted. A zero count is not a heartbeat. */
  record(storedCount: number): Promise<void>;
  status(): Promise<IngestStatus>;
}

const REDIS_KEY = 'ingest:last-message-at';

/** Long enough that the key outlives any outage worth alerting on. */
const REDIS_TTL_SECONDS = 30 * 24 * 60 * 60;

/**
 * Redis writes are throttled to this while the in-process mirror updates every
 * time, so a busy fleet costs ~12 writes a minute instead of one per batch.
 */
const RECORD_MIN_INTERVAL_MS = 5_000;

interface IngestHealthPluginOptions {
  /** Silence longer than this is `stale`. Default 900s (15 min). */
  staleAfterSeconds?: number;
}

async function ingestHealthPlugin(fastify: FastifyInstance, options: IngestHealthPluginOptions) {
  const thresholdSeconds = options.staleAfterSeconds ?? config.INGEST_STALE_AFTER_SECONDS;

  const startedAt = Date.now();
  let lastMessageAt: number | null = null;
  let lastWrittenAt = 0;
  let storedSinceStart = 0;

  const ingestHealth: IngestHealth = {
    async record(storedCount: number): Promise<void> {
      if (storedCount <= 0) return;

      const now = Date.now();
      lastMessageAt = now;
      storedSinceStart += storedCount;

      if (now - lastWrittenAt < RECORD_MIN_INTERVAL_MS) return;
      lastWrittenAt = now;

      try {
        await fastify.redis.setex(REDIS_KEY, REDIS_TTL_SECONDS, String(now));
      } catch (error) {
        // Losing the write only costs restart-survival, so it must never
        // interrupt the webhook that is otherwise succeeding.
        fastify.log.warn({ err: error }, 'Failed to persist ingest timestamp');
      }
    },

    async status(): Promise<IngestStatus> {
      let last = lastMessageAt;

      if (last === null) {
        try {
          const stored = await fastify.redis.get(REDIS_KEY);
          const parsed = stored === null ? NaN : Number(stored);
          if (Number.isFinite(parsed)) last = parsed;
        } catch (error) {
          fastify.log.warn({ err: error }, 'Failed to read ingest timestamp');
        }
      }

      const now = Date.now();

      if (last === null) {
        // Nothing has ever arrived. That is expected on a fresh deployment and
        // alarming once the process has been up longer than the threshold —
        // which is what catches an onboarding where no device was ever wired up.
        const uptimeSeconds = (now - startedAt) / 1000;
        return {
          state: uptimeSeconds > thresholdSeconds ? 'stale' : 'unknown',
          lastMessageAt: null,
          secondsSinceLastMessage: null,
          thresholdSeconds,
          storedSinceStart,
        };
      }

      const secondsSinceLastMessage = Math.floor((now - last) / 1000);

      return {
        state: secondsSinceLastMessage > thresholdSeconds ? 'stale' : 'ok',
        lastMessageAt: new Date(last).toISOString(),
        secondsSinceLastMessage,
        thresholdSeconds,
        storedSinceStart,
      };
    },
  };

  fastify.decorate('ingestHealth', ingestHealth);
  fastify.log.info({ thresholdSeconds }, 'Ingest health plugin initialized');
}

declare module 'fastify' {
  interface FastifyInstance {
    ingestHealth: IngestHealth;
  }
}

export default fp(ingestHealthPlugin, {
  name: 'ingestHealth',
  dependencies: ['redis'],
  fastify: '5.x',
});
