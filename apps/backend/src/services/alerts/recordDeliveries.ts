import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { settleDeliveries } from './delivery.js';
import type { ActionWithType } from './matching.js';

/**
 * A delivery row per channel the rule asked for, so "nobody was told" is a
 * fact in the database rather than a silence. They start PENDING; the
 * dispatchers that own each channel mark them.
 */
export async function recordDeliveries(
  fastify: FastifyInstance,
  rows: Prisma.AlertCreateManyInput[],
  rulesByKey: Map<string, ActionWithType>
): Promise<void> {
  const alerts = await fastify.prisma.alert.findMany({
    where: { dedupeKey: { in: rows.map((row) => row.dedupeKey) } },
  });

  const deliveries: Prisma.AlertDeliveryCreateManyInput[] = [];
  for (const alert of alerts) {
    const rule = rulesByKey.get(alert.dedupeKey);
    if (!rule) continue;
    if (rule.notifyInApp)
      deliveries.push({
        organizationId: alert.organizationId,
        alertId: alert.id,
        channel: 'IN_APP',
      });
    if (rule.notifyEmail)
      deliveries.push({
        organizationId: alert.organizationId,
        alertId: alert.id,
        channel: 'EMAIL',
      });
    if (rule.notifyWebhook)
      deliveries.push({
        organizationId: alert.organizationId,
        alertId: alert.id,
        channel: 'WEBHOOK',
      });
    if (rule.notifyPush)
      deliveries.push({
        organizationId: alert.organizationId,
        alertId: alert.id,
        channel: 'PUSH',
      });
  }

  if (deliveries.length === 0) return;

  await fastify.prisma.alertDelivery.createMany({
    data: deliveries,
    skipDuplicates: true,
  });

  // Only the alerts that still have something unsent.
  //
  // The lookup above finds every alert carrying one of these dedupe keys,
  // which includes the ones the window suppressed — `createMany` skipped
  // their rows, but the alerts are still there from the first time. Their
  // deliveries are already SENT, and `(alertId, channel)` is unique so no new
  // row appears. But sending is not gated on the row: `settleDeliveries`
  // filters on PENDING only when it writes the result back, after the mail
  // and the push have gone out. A batch mixing one fresh incident with three
  // repeats therefore sent four emails and buzzed four times, which is the
  // thing the dedupe window exists to prevent.
  const pending = await fastify.prisma.alertDelivery.findMany({
    where: { alertId: { in: alerts.map((alert) => alert.id) }, status: 'PENDING' },
    select: { alertId: true },
  });
  if (pending.length === 0) return;

  const unsent = new Set(pending.map((delivery) => delivery.alertId));
  await settleDeliveries(
    fastify,
    alerts
      .filter((alert) => unsent.has(alert.id))
      .map((alert) => ({ ...alert, action: rulesByKey.get(alert.dedupeKey) ?? null }))
  );
}
