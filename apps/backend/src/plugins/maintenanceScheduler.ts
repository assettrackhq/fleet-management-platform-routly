import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { collectDocumentExpiries } from '../services/maintenance/documents.js';
import { collectDueReminders, type ReminderOutcome } from '../services/maintenance/reminders.js';

/**
 * The timer behind service reminders.
 *
 * A plan that only turns red on a screen is a plan somebody finds after the
 * breakdown. This is the part that goes and tells them: once a day, every
 * organisation, in-app and — where SMTP is configured and the person asked for
 * it — by email.
 *
 * Unlike retention there is no switch. Nothing is deleted and nothing leaves
 * the system that the operator did not already ask for by writing a plan, so
 * requiring a second opt-in would only mean reminders that silently never run.
 *
 * Hourly tick, lock held just under a day: "about once a day" without a cron
 * parser. A service interval is measured in months; nothing here is punctual.
 */

const TICK_MS = 60 * 60 * 1000;
/** Long enough that a container restarting does not send a second round. */
const FIRST_RUN_DELAY_MS = 60 * 1000;
const LOCK_KEY = 'routly:maintenance:reminders';
const LOCK_SECONDS = 23 * 60 * 60;

interface RedisLike {
  set(key: string, value: string, mode: 'EX', seconds: number, flag: 'NX'): Promise<string | null>;
}

/** Redis if it is there, memory if it is not — a single instance is still safe. */
function claimRun(fastify: FastifyInstance): Promise<boolean> {
  const redis = (fastify as unknown as { redis?: RedisLike }).redis;
  if (!redis) return Promise.resolve(true);
  return redis.set(LOCK_KEY, '1', 'EX', LOCK_SECONDS, 'NX').then((result) => result === 'OK');
}

async function maintenanceSchedulerPlugin(fastify: FastifyInstance): Promise<void> {
  const tick = async (options: { force?: boolean } = {}) => {
    try {
      if (!options.force && !(await claimRun(fastify))) return;

      const outcome = await collectDueReminders(fastify);
      // Its own failure, not the tick's: the plan reminders above are already
      // marked as sent, so a document step that threw past this point would
      // drop their email for good.
      let documents: ReminderOutcome = { created: 0, plans: 0, mail: [] };
      try {
        documents = await collectDocumentExpiries(fastify);
      } catch (error) {
        fastify.log.error({ err: error }, 'Document expiry watch failed');
      }
      const mail = [...outcome.mail];
      for (const recipient of documents.mail) {
        const existing = mail.find((row) => row.email === recipient.email);
        if (existing) existing.notifications.push(...recipient.notifications);
        else mail.push(recipient);
      }

      if (mail.length > 0 && fastify.mailer) {
        // Off the critical path, like every other send: a mail server being
        // down must not stop the in-app reminder that is already written.
        void fastify.mailer.send(mail).catch((error: unknown) => {
          fastify.log.warn({ err: error }, 'Failed to send maintenance email');
        });
      }

      // Silent on a quiet day. A daily line saying "0 plans" is a line people
      // learn to skip, and this is the log that matters when it says something.
      if (outcome.plans > 0 || documents.plans > 0) {
        fastify.log.info(
          {
            plans: outcome.plans,
            notifications: outcome.created + documents.created,
            emails: mail.length,
            documents: documents.plans,
          },
          'Maintenance reminders raised'
        );
      }
    } catch (error) {
      // A failing tick must never take the process down with it.
      fastify.log.error({ err: error }, 'Maintenance reminder tick failed');
    }
  };

  // The first run is not on the hour: a fleet that deploys at 09:00 should hear
  // about an overdue truck at 09:01, not at 10:00.
  const first = setTimeout(() => void tick(), FIRST_RUN_DELAY_MS);
  first.unref();

  const timer = setInterval(() => void tick(), TICK_MS);
  timer.unref();

  fastify.addHook('onClose', async () => {
    clearTimeout(first);
    clearInterval(timer);
  });

  fastify.decorate('runMaintenanceReminders', tick);
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Exposed for tests and for an admin who wants the run now. */
    runMaintenanceReminders: (options?: { force?: boolean }) => Promise<void>;
  }
}

export default fp(maintenanceSchedulerPlugin, {
  name: 'maintenance-scheduler',
  dependencies: ['prisma'],
});
