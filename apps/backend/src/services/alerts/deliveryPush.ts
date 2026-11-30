import type { Alert, EventAction } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { tokensForUsers } from '../push/index.js';

export async function sendPush(
  fastify: FastifyInstance,
  alerts: Array<Alert & { action: EventAction | null }>
): Promise<void> {
  const wanted = alerts.filter((alert) => alert.action?.notifyPush);
  if (wanted.length === 0) return;

  const settle = async (ids: string[], status: 'SENT' | 'SKIPPED' | 'FAILED', error?: string) => {
    if (ids.length === 0) return;
    await fastify.prisma.alertDelivery.updateMany({
      where: { alertId: { in: ids }, channel: 'PUSH', status: 'PENDING' },
      data: {
        status,
        attempts: 1,
        error: error ?? null,
        ...(status === 'SENT' ? { deliveredAt: new Date() } : {}),
      },
    });
  };

  const ids = wanted.map((alert) => alert.id);

  if (!fastify.push) {
    await settle(ids, 'SKIPPED', 'No push transport is configured');
    return;
  }

  const users = await fastify.prisma.user.findMany({
    where: { organizationId: { in: [...new Set(wanted.map((a) => a.organizationId))] } },
    select: { id: true },
  });
  const tokens = await tokensForUsers(
    fastify,
    users.map((user) => user.id)
  );

  if (tokens.length === 0) {
    await settle(ids, 'SKIPPED', 'No device is registered for push');
    return;
  }

  try {
    await fastify.push.send(
      wanted.flatMap((alert) =>
        tokens.map((token) => ({ token, title: alert.title, body: alert.message }))
      )
    );
    await settle(ids, 'SENT');
  } catch (error) {
    await settle(ids, 'FAILED', error instanceof Error ? error.message : 'Unknown push failure');
  }
}
