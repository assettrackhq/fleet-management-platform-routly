import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import type { TelemetryStore } from 'fleet-telematics-engine';
import type { ReportMailTransport } from './delivery.js';
import { executeScheduledRun } from './runs/scheduled.js';
import { isDue, parseSchedule } from './schedule.js';

/**
 * Runs the report templates that are due.
 *
 * Called on a timer. Everything it decides — whether a report is owed, what
 * period it covers, what the email says — lives in `schedule.ts` and
 * `delivery.ts`; this walks the rows, holds the lock and records the outcome.
 */

/** `SET key … NX EX` semantics: only the first caller in the window wins. */
export interface RunLock {
  claim(key: string, seconds: number): Promise<boolean>;
}

export interface RunnerDeps {
  prisma: PrismaClient;
  transport: ReportMailTransport | null;
  lock: RunLock;
  logger?: FastifyBaseLogger;
  /** For sensor-statistic report columns; absent in unit fixtures without them. */
  telemetry?: TelemetryStore;
  now?: () => Date;
}

export interface RunSummary {
  considered: number;
  ran: number;
  sent: number;
  failed: number;
}

/**
 * The lock is held for slightly less than the interval between ticks: long
 * enough that two instances cannot both take the same tick, short enough that a
 * crashed run does not block the next one for long.
 */
const LOCK_KEY = 'reports:scheduler';
const LOCK_SECONDS = 240;

export async function runDueReports({
  prisma,
  transport,
  lock,
  logger,
  telemetry,
  now = () => new Date(),
}: RunnerDeps): Promise<RunSummary> {
  const summary: RunSummary = { considered: 0, ran: 0, sent: 0, failed: 0 };

  if (!(await lock.claim(LOCK_KEY, LOCK_SECONDS))) return summary;

  const scheduled = await prisma.reportTemplate.findMany({
    where: { schedule: { not: null }, organizationId: { not: null }, isDefault: false },
    include: { Organization: { select: { timezone: true } } },
  });
  summary.considered = scheduled.length;

  for (const saved of scheduled) {
    if (!saved.organizationId) continue;
    const timeZone = saved.Organization?.timezone ?? 'UTC';
    const schedule = parseSchedule(saved.schedule);
    if (!schedule) {
      logger?.warn({ reportId: saved.id, schedule: saved.schedule }, 'Unreadable report schedule');
      continue;
    }

    const at = now();
    // Never run: the save is the baseline, so the first delivery is the next
    // occurrence rather than a backfill of the period before it existed.
    if (!isDue(schedule, at, saved.lastRunAt ?? saved.createdAt, timeZone)) continue;

    summary.ran += 1;

    const outcome = await executeScheduledRun(
      prisma,
      { ...saved, organizationId: saved.organizationId },
      schedule,
      at,
      timeZone,
      transport,
      logger,
      telemetry
    );

    summary.sent += outcome.sent;
    if (outcome.status === 'failed') summary.failed += 1;

    // The run is recorded whatever happened, so a report that fails every time
    // is not retried every five minutes — and the reason is visible.
    await prisma.reportTemplate.update({
      where: { id: saved.id, organizationId: saved.organizationId },
      data: {
        lastRunAt: at,
        lastStatus: outcome.status,
        lastError: outcome.error ?? null,
      },
    });
  }

  if (summary.ran > 0) {
    logger?.info(summary, 'Scheduled reports processed');
  }
  return summary;
}
