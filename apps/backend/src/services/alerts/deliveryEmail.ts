import type { Alert, EventAction } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import type { Recipient } from '../notifications/email/NotificationMailer.js';

export async function sendEmail(
  fastify: FastifyInstance,
  alerts: Array<Alert & { action: EventAction | null }>
): Promise<void> {
  const wanted = alerts.filter((alert) => alert.action?.notifyEmail);
  if (wanted.length === 0) return;

  const fail = async (ids: string[], error: string) => {
    await fastify.prisma.alertDelivery.updateMany({
      where: { alertId: { in: ids }, channel: 'EMAIL', status: 'PENDING' },
      data: { status: 'SKIPPED', error },
    });
  };

  if (!fastify.mailer) {
    await fail(
      wanted.map((a) => a.id),
      'No mail transport is configured'
    );
    return;
  }

  const users = await fastify.prisma.user.findMany({
    where: { organizationId: { in: [...new Set(wanted.map((a) => a.organizationId))] } },
    select: { email: true, organizationId: true },
  });

  const vehicles = await fastify.prisma.vehicle.findMany({
    where: { id: { in: [...new Set(wanted.map((a) => a.vehicleId))] } },
    select: { id: true, name: true, plateNumber: true },
  });
  const vehicleName = new Map(vehicles.map((v) => [v.id, v.name || v.plateNumber || 'Vehicle']));

  // One message per recipient, not per alert: a rule that fires for twenty
  // vehicles at once should produce one email, which is the same grouping the
  // routine notification mail already uses.
  const byEmail = new Map<string, Recipient>();
  const attempted: string[] = [];

  for (const alert of wanted) {
    const recipients = users.filter(
      (user) => user.organizationId === alert.organizationId && user.email
    );
    if (recipients.length === 0) continue;
    attempted.push(alert.id);

    for (const user of recipients) {
      const entry = byEmail.get(user.email) ?? {
        email: user.email,
        category: 'alerts',
        notifications: [],
      };
      entry.notifications.push({
        type: alert.type,
        title: alert.title,
        message: alert.message,
        severity: alert.severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
        vehicleId: alert.vehicleId,
        vehicleName: vehicleName.get(alert.vehicleId) ?? 'Vehicle',
        timestamp: alert.timestamp,
      });
      byEmail.set(user.email, entry);
    }
  }

  const unreachable = wanted.filter((a) => !attempted.includes(a.id)).map((a) => a.id);
  if (unreachable.length > 0) await fail(unreachable, 'No recipient in this organisation');
  if (attempted.length === 0) return;

  try {
    await fastify.mailer.send([...byEmail.values()]);
    await fastify.prisma.alertDelivery.updateMany({
      where: { alertId: { in: attempted }, channel: 'EMAIL', status: 'PENDING' },
      data: { status: 'SENT', attempts: 1, deliveredAt: new Date() },
    });
  } catch (error) {
    // Left FAILED with the reason rather than swallowed: an alert that reached
    // nobody has to be distinguishable from an alert that was never raised.
    await fastify.prisma.alertDelivery.updateMany({
      where: { alertId: { in: attempted }, channel: 'EMAIL', status: 'PENDING' },
      data: {
        status: 'FAILED',
        attempts: 1,
        error: error instanceof Error ? error.message : 'Unknown mail failure',
      },
    });
  }
}
