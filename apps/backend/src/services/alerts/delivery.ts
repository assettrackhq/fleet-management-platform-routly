import type { Alert, EventAction } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { filterMatches } from '../webhooks/matching.js';
import { sendEmail } from './deliveryEmail.js';
import { sendPush } from './deliveryPush.js';

/**
 * Settles the delivery rows the pipeline wrote as PENDING.
 *
 * Three channels, three different notions of "delivered":
 *
 * - IN_APP is the alert row itself. The panel reads alerts, so once the row is
 *   committed the delivery has happened; there is nothing left to fail.
 * - EMAIL is a real send to real addresses, and can fail. Recipients are the
 *   organisation's users who have not opted out — an alert rule that asks for
 *   email is an explicit request, so it is not gated a second time by the
 *   per-category preferences that govern routine notifications.
 * - WEBHOOK is dispatched by the existing outbound pipeline, which keeps its
 *   own per-attempt log in `WebhookDelivery`. Recording it here answers only
 *   the question that log cannot: whether anything was subscribed at all.
 * - PUSH has no transport in this stack yet. It is still worth attempting: the
 *   delivery row distinguishes "nobody registered a device" from "there is no
 *   way to reach the ones who did", and both are things an operator wondering
 *   why their phone stayed quiet needs to be able to read.
 */
export async function settleDeliveries(
  fastify: FastifyInstance,
  alerts: Array<Alert & { action: EventAction | null }>
): Promise<void> {
  if (alerts.length === 0) return;

  // Four channels, four independent settlements — they touch different rows and
  // different transports. Run in sequence this was the mail round-trip plus the
  // push round-trip plus two updates, one after another, on the ingest path.
  await Promise.all([
    markInApp(fastify, alerts),
    markWebhook(fastify, alerts),
    sendEmail(fastify, alerts),
    sendPush(fastify, alerts),
  ]);
}

async function markInApp(fastify: FastifyInstance, alerts: Array<Alert>): Promise<void> {
  await fastify.prisma.alertDelivery.updateMany({
    where: { alertId: { in: alerts.map((a) => a.id) }, channel: 'IN_APP', status: 'PENDING' },
    data: { status: 'SENT', attempts: 1, deliveredAt: new Date() },
  });
}

async function markWebhook(
  fastify: FastifyInstance,
  alerts: Array<Alert & { action: EventAction | null }>
): Promise<void> {
  const wanted = alerts.filter((alert) => alert.action?.notifyWebhook);
  if (wanted.length === 0) return;

  const subscriptions = await fastify.prisma.webhookSubscription.findMany({
    where: {
      organizationId: { in: [...new Set(wanted.map((a) => a.organizationId))] },
      isEnabled: true,
    },
    select: { organizationId: true, eventTypeFilters: true },
  });

  const subscribed = (organizationId: string, type: string) =>
    subscriptions.some(
      (sub) => sub.organizationId === organizationId && filterMatches(sub.eventTypeFilters, type)
    );

  const sent = wanted.filter((a) => subscribed(a.organizationId, a.type)).map((a) => a.id);
  const skipped = wanted.filter((a) => !sent.includes(a.id)).map((a) => a.id);

  if (sent.length > 0) {
    await fastify.prisma.alertDelivery.updateMany({
      where: { alertId: { in: sent }, channel: 'WEBHOOK', status: 'PENDING' },
      data: { status: 'SENT', attempts: 1, deliveredAt: new Date() },
    });
  }
  if (skipped.length > 0) {
    await fastify.prisma.alertDelivery.updateMany({
      where: { alertId: { in: skipped }, channel: 'WEBHOOK', status: 'PENDING' },
      data: { status: 'SKIPPED', error: 'No enabled webhook subscription matches this event type' },
    });
  }
}
