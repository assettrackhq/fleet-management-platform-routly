import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { viewersByVehicle } from '../../lib/rbac/index.js';
import { AlertPipeline } from '../alerts/AlertPipeline.js';
import type { MatchableEvent } from '../alerts/matching.js';
import type { Recipient } from '../notifications/email/NotificationMailer.js';
import { channelsOf } from '../notifications/preferences.js';
import { reminderData, reminderMessage, reminderSeverity, reminderTitle } from './describe.js';
import { standingOf } from './due.js';
import { reminderKey, snapshotMissingOrigins } from './origins.js';
import { readingsFor } from './readings.js';
import { markNotified } from './remindersMark.js';

/**
 * Turning a plan that has come due into something somebody sees.
 *
 * A plan is told about once per crossing, not once per tick: `lastNotifiedStatus`
 * holds what was last said about the current interval, so a truck that stays
 * overdue for a fortnight produces one notification and not fourteen. Going
 * from due-soon to overdue is a second crossing and is worth saying again, and
 * completing the service clears both fields so the next interval starts clean.
 *
 * Every organisation at once, because this runs from a timer rather than from a
 * request and there is no tenant to scope it to.
 */

export interface ReminderOutcome {
  /** In-app notifications written. */
  created: number;
  /** Plans that crossed into a new standing this run. */
  plans: number;
  /** Who to email, already grouped — the caller sends it. */
  mail: Recipient[];
}

const EMPTY: ReminderOutcome = { created: 0, plans: 0, mail: [] };
const NO_READING = {
  odometerMeters: 0,
  engineSeconds: 0,
  hasOdometer: false,
  hasEngineSeconds: false,
};

export async function collectDueReminders(fastify: FastifyInstance): Promise<ReminderOutcome> {
  const found = await fastify.prisma.maintenancePlan.findMany({
    where: { isEnabled: true },
    include: {
      Vehicle: {
        select: { id: true, name: true, plateNumber: true, archivedAt: true, groupId: true },
      },
    },
  });
  if (found.length === 0) return EMPTY;

  const readings = await readingsFor(fastify, [...new Set(found.map((plan) => plan.vehicleId))]);
  // Before the standings: a plan written before its vehicle reported takes its
  // origin from the first reading there is, here, once (see origins.ts).
  const plans = await snapshotMissingOrigins(fastify, found, readings);
  const now = new Date();

  const crossed = plans.flatMap((plan) => {
    // A vehicle taken off the road does not need reminding; its plans wait.
    if (plan.Vehicle.archivedAt !== null) return [];
    const reading = readings.get(plan.vehicleId) ?? NO_READING;
    const standing = standingOf(plan, { ...reading, now });
    if (standing.status === 'OK') return [];
    if (plan.lastNotifiedStatus === standing.status) return [];
    return [{ plan, standing, key: reminderKey(plan, standing.status) }];
  });
  if (crossed.length === 0) return EMPTY;

  // Who gets told: the users who can see the vehicle, not the whole
  // organisation. Grants are resolved in one batch per organisation — a
  // per-row canAccessVehicle loop would put the access check in the hot path
  // of every plan, and managers are never restricted by grants.
  const access = await viewersByVehicle(fastify, crossed);

  const orgIds = [...new Set(crossed.map((row) => row.plan.organizationId))];
  const [users, previously] = await Promise.all([
    fastify.prisma.user.findMany({
      where: { organizationId: { in: orgIds }, banned: { not: true } },
      include: { notificationPreferences: true },
    }),
    // A crossing whose inbox rows already exist was told in a run whose alert
    // pipeline then failed, so the plan was left unmarked to retry it. The
    // retry is for the alert rules; the people have heard. `createMany` is
    // all-or-nothing, so any row for the key means every row for it.
    // note: someone who takes these by email only leaves no row behind, and
    // gets that email again on the retry — the price of not adding a column.
    fastify.prisma.notification.findMany({
      where: { eventId: { in: crossed.map((row) => row.key) } },
      select: { eventId: true },
      distinct: ['eventId'],
    }),
  ]);
  const alreadyTold = new Set(previously.map((row) => row.eventId));

  const byOrg = new Map<string, typeof users>();
  for (const user of users) {
    byOrg.set(user.organizationId, [...(byOrg.get(user.organizationId) ?? []), user]);
  }

  const notifications: Prisma.NotificationCreateManyInput[] = [];
  const mailByEmail = new Map<string, Recipient>();
  const pipelineEvents: MatchableEvent[] = [];

  for (const { plan, standing, key } of crossed) {
    const vehicleName = plan.Vehicle.name || plan.Vehicle.plateNumber;
    const title = reminderTitle(plan.name, vehicleName, standing.status);
    const message = reminderMessage(plan.name, vehicleName, standing.status, standing.leading);
    const severity = reminderSeverity(standing.status);
    const data = reminderData(plan, standing.status, standing.leading);
    // The two types NotificationService has listed since the beginning and
    // nothing has ever emitted.
    const type = standing.status === 'OVERDUE' ? 'MAINTENANCE_OVERDUE' : 'MAINTENANCE_DUE';

    // The interval is part of the id: with a zero dedupe window the id IS the
    // bucket, and a bare plan:status would suppress every later cycle's
    // OVERDUE behind the first one, for ever.
    pipelineEvents.push({ id: key, vehicleId: plan.vehicleId, type, timestamp: now, data });
    if (alreadyTold.has(key)) continue;

    const viewers = (byOrg.get(plan.organizationId) ?? []).filter((user) =>
      access.get(plan.vehicleId)?.has(user.id)
    );
    for (const user of viewers) {
      const channel = channelsOf(user.notificationPreferences).maintenance;
      // No preference row means the defaults, and the default is to be told.
      if (channel.inApp) {
        notifications.push({
          organizationId: plan.organizationId,
          userId: user.id,
          type,
          title,
          message,
          severity,
          vehicleId: plan.vehicleId,
          eventId: key,
          data: data as Prisma.InputJsonValue,
        });
      }

      // Missing preferences enable email, like @default(true) in the schema —
      // a missing row would read as opted out.
      if (user.email && channel.email) {
        const recipient = mailByEmail.get(user.email) ?? {
          email: user.email,
          category: 'maintenance',
          notifications: [],
        };
        recipient.notifications.push({
          type,
          title,
          message,
          severity,
          vehicleId: plan.vehicleId,
          vehicleName,
          timestamp: now,
        });
        mailByEmail.set(user.email, recipient);
      }
    }
  }

  if (notifications.length > 0) {
    await fastify.prisma.notification.createMany({ data: notifications });
  }

  // The same crossing as an alert-rule event: a rule on MAINTENANCE_OVERDUE
  // gets its webhook and email without a new mechanism. A failure here must
  // not eat the reminders already written above — and must not be marked as
  // said either, or the rule's webhook never hears of it. Left unmarked, the
  // next run retries the pipeline and skips the people (see `alreadyTold`).
  let delivered = true;
  try {
    await new AlertPipeline(fastify).process(pipelineEvents);
  } catch (error) {
    delivered = false;
    fastify.log.warn({ err: error }, 'Maintenance crossings not delivered to alert rules');
  }

  // Marked after the write, so a run that dies halfway repeats a reminder
  // rather than swallowing one. A duplicate is noise; a missed service is a
  // breakdown.
  if (delivered) {
    await markNotified(fastify, crossed, now);
  }

  return { created: notifications.length, plans: crossed.length, mail: [...mailByEmail.values()] };
}
