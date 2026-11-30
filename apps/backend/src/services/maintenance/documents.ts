import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { UNRESTRICTED_ROLES } from '../../lib/rbac/accessControl.js';
import { viewersByVehicle } from '../../lib/rbac/index.js';
import { AlertPipeline } from '../alerts/AlertPipeline.js';
import { describeEvent } from '../alerts/describe.js';
import type { MatchableEvent } from '../alerts/matching.js';
import type { Recipient } from '../notifications/email/NotificationMailer.js';
import { channelsOf } from '../notifications/preferences.js';
import { alertTypeOf, dueDocuments } from './documentsDue.js';
import { markSent, unsent } from './documentsSent.js';
import type { ReminderOutcome } from './reminders.js';

/**
 * Document expiry watch: vehicle insurance and inspection, driver
 * licences. The dates are plain fields on the driver and the vehicle;
 * nothing else reminds about any of them.
 *
 * Two bands: expiring within 30 days, and expired. What was already said is
 * remembered per document, band and date (`documentsSent.ts`). Vehicle
 * documents go to whoever can see the vehicle; driver paperwork is a
 * manager's job, so it goes to unrestricted roles only.
 */

const EXPIRING_DAYS = 30;
const NOTHING: ReminderOutcome = { created: 0, plans: 0, mail: [] };

export async function collectDocumentExpiries(fastify: FastifyInstance): Promise<ReminderOutcome> {
  const now = new Date();
  const horizon = new Date(now.getTime() + EXPIRING_DAYS * 86_400_000);

  const fresh = await unsent(fastify, await dueDocuments(fastify, now, horizon));
  if (fresh.length === 0) return NOTHING;

  const orgIds = [...new Set(fresh.map((doc) => doc.organizationId))];
  const users = await fastify.prisma.user.findMany({
    where: { organizationId: { in: orgIds }, banned: { not: true } },
    include: { notificationPreferences: true },
  });
  const byOrg = new Map<string, typeof users>();
  for (const user of users) {
    byOrg.set(user.organizationId, [...(byOrg.get(user.organizationId) ?? []), user]);
  }

  // Driver paperwork rides on the driver's current vehicle for mail, which
  // needs a vehicle id. No assignment, no email — the in-app row still lands.
  const driverIds = [
    ...new Set(fresh.map((doc) => doc.driverId).filter((id): id is string => id !== null)),
  ];
  const driverVehicle = new Map<string, string>();
  if (driverIds.length > 0) {
    const assignments = await fastify.prisma.driverAssignment.findMany({
      where: { driverId: { in: driverIds }, endedAt: null },
      select: { driverId: true, vehicleId: true },
    });
    for (const assignment of assignments) {
      driverVehicle.set(assignment.driverId, assignment.vehicleId);
    }
  }

  const vehicleDocs = fresh.filter((doc) => doc.vehicleId !== null);
  const access =
    vehicleDocs.length > 0
      ? await viewersByVehicle(
          fastify,
          vehicleDocs.map((doc) => ({
            plan: {
              organizationId: doc.organizationId,
              vehicleId: doc.vehicleId as string,
              Vehicle: { groupId: doc.groupId },
            },
          }))
        )
      : new Map<string, Set<string>>();

  const notifications: Prisma.NotificationCreateManyInput[] = [];
  const mailByEmail = new Map<string, Recipient>();
  const pipelineEvents: MatchableEvent[] = [];

  for (const doc of fresh) {
    const type = alertTypeOf(doc);
    const severity = doc.expired ? 'CRITICAL' : 'WARNING';
    const { title, message } = describeEvent(
      { type, data: { label: doc.label, expiry: doc.expiry.toISOString().slice(0, 10) } },
      doc.vehicleName
    );
    const data = {
      documentKey: doc.key,
      expiry: doc.expiry.toISOString(),
    } as Prisma.InputJsonValue;

    if (doc.vehicleId) {
      pipelineEvents.push({
        id: `${doc.key}:${doc.expiry.toISOString().slice(0, 10)}`,
        vehicleId: doc.vehicleId,
        type,
        timestamp: now,
        data: { documentKey: doc.key },
      });
    }

    const viewers = (byOrg.get(doc.organizationId) ?? []).filter((user) => {
      if ((UNRESTRICTED_ROLES as readonly string[]).includes(user.role)) return true;
      if (!doc.vehicleId) return false;
      return access.get(doc.vehicleId)?.has(user.id) ?? false;
    });

    for (const user of viewers) {
      const channel = channelsOf(user.notificationPreferences).maintenance;
      if (channel.inApp) {
        notifications.push({
          organizationId: doc.organizationId,
          userId: user.id,
          type,
          title,
          message,
          severity,
          vehicleId: doc.vehicleId,
          data,
        });
      }
      if (user.email && channel.email) {
        const mailVehicleId =
          doc.vehicleId ?? (doc.driverId ? driverVehicle.get(doc.driverId) : undefined);
        if (!mailVehicleId) continue;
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
          vehicleId: mailVehicleId,
          vehicleName: doc.vehicleName,
          timestamp: now,
        });
        mailByEmail.set(user.email, recipient);
      }
    }
  }

  if (notifications.length > 0) {
    await fastify.prisma.notification.createMany({ data: notifications, skipDuplicates: true });
  }
  if (pipelineEvents.length > 0) {
    try {
      await new AlertPipeline(fastify).process(pipelineEvents);
    } catch (error) {
      fastify.log.warn({ err: error }, 'Document expiries not delivered to alert rules');
    }
  }
  // Remembered before the mail goes, like a plan reminder: a mail server that
  // is down loses one email rather than sending the same one every morning.
  await markSent(fastify, fresh);

  return { created: notifications.length, plans: fresh.length, mail: [...mailByEmail.values()] };
}
