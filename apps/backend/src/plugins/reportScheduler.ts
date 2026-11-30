import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { readEmailConfig } from '../services/notifications/email/config.js';
import { createSmtpTransport } from '../services/notifications/email/transport.js';
import type { ReportMail, ReportMailTransport } from '../services/reports/delivery.js';
import { type RunLock, runDueReports } from '../services/reports/runner.js';

/**
 * The timer behind scheduled reports.
 *
 * A report template with a schedule is worth nothing without something to run it —
 * the fields existed in the database for months while nothing read them, which
 * is the worst version of a feature: it looks configured and does nothing.
 *
 * The tick is deliberately coarse. A report is due at an hour, not a second,
 * and a five-minute cadence keeps the query cheap and the lock simple.
 */

const TICK_MS = 5 * 60 * 1000;

/** Redis if it is there, memory if it is not — a single instance is still safe. */
function createLock(fastify: FastifyInstance): RunLock {
  const redis = (fastify as unknown as { redis?: RedisLike }).redis;
  if (!redis) {
    const held = new Map<string, number>();
    return {
      async claim(key, seconds) {
        const now = Date.now();
        const until = held.get(key);
        if (until !== undefined && until > now) return false;
        held.set(key, now + seconds * 1000);
        return true;
      },
    };
  }

  return {
    async claim(key, seconds) {
      const result = await redis.set(key, '1', 'EX', seconds, 'NX');
      return result === 'OK';
    },
  };
}

interface RedisLike {
  set(
    key: string,
    value: string,
    mode: 'EX',
    seconds: number,
    condition: 'NX'
  ): Promise<string | null>;
}

/** Reuses the notification SMTP settings; reports need no account of their own. */
function createTransport(): ReportMailTransport | null {
  const config = readEmailConfig();
  if (!config) return null;

  const mailer = createSmtpTransport(config);
  return {
    async send(mail: ReportMail) {
      await mailer.send(mail);
    },
  };
}

async function reportSchedulerPlugin(fastify: FastifyInstance): Promise<void> {
  const transport = createTransport();
  const lock = createLock(fastify);

  if (!transport) {
    fastify.log.warn(
      'Scheduled reports will be generated but not delivered: SMTP is not configured'
    );
  }

  const tick = async () => {
    try {
      await runDueReports({
        prisma: fastify.prisma,
        transport,
        lock,
        logger: fastify.log,
        telemetry: fastify.telemetry,
      });
    } catch (error) {
      // A failing tick must never take the process down with it.
      fastify.log.error({ err: error }, 'Report scheduler tick failed');
    }
  };

  const timer = setInterval(tick, TICK_MS);
  // The process should be free to exit for a job that can wait five minutes.
  timer.unref();

  fastify.addHook('onClose', async () => clearInterval(timer));
  fastify.decorate('runDueReports', tick);
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Exposed for the admin route that runs a report on demand. */
    runDueReports: () => Promise<void>;
  }
}

export default fp(reportSchedulerPlugin, {
  name: 'report-scheduler',
  dependencies: ['prisma'],
  fastify: '5.x',
});
