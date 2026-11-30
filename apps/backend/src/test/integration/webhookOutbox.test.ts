/**
 * The webhook outbox (#496): a delivery is unique per subscription and source,
 * and two sweepers claiming at once never take the same row.
 */

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPrismaClient } from '../../lib/prismaClient.js';
import { WebhookSweeper } from '../../services/webhooks/WebhookSweeper.js';

process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as never;
let prisma: PrismaClient;
let organizationId: string;
let subscriptionId: string;

describeIntegration('Webhook outbox', () => {
  beforeAll(async () => {
    prisma = createPrismaClient();
    const org = await prisma.organization.create({
      data: { name: 'Outbox', slug: `outbox-${randomUUID().slice(0, 8)}` },
    });
    organizationId = org.id;
    subscriptionId = (
      await prisma.webhookSubscription.create({
        data: { organizationId, url: 'https://good.example/hook', secret: 's' },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.organization.deleteMany({ where: { id: organizationId } });
    await prisma.$disconnect();
  });

  it('keeps one delivery per subscription and event', async () => {
    const eventId = randomUUID();
    const row = { organizationId, subscriptionId, eventId, eventOccurredAt: new Date() };

    const first = await prisma.webhookDelivery.createMany({ data: [row], skipDuplicates: true });
    const second = await prisma.webhookDelivery.createMany({ data: [row], skipDuplicates: true });

    expect([first.count, second.count]).toEqual([1, 0]);
  });

  it('hands each due row to one sweeper only', async () => {
    await prisma.webhookDelivery.deleteMany({ where: { subscriptionId } });
    await prisma.webhookDelivery.createMany({
      data: Array.from({ length: 12 }, () => ({
        organizationId,
        subscriptionId,
        activityId: randomUUID(),
        nextRetryAt: new Date(Date.now() - 1000),
      })),
    });
    const attempted: string[] = [];
    const dispatcher = {
      attemptDelivery: async (id: string) => {
        attempted.push(id);
      },
    } as never;
    const sweepers = [1, 2, 3].map(
      () => new WebhookSweeper(prisma, log, dispatcher, { batchSize: 5, intervalMs: 60_000 })
    );

    // Sources that no longer exist are dead-lettered rather than attempted, so
    // what was claimed is read from the rows left behind.
    await Promise.all(sweepers.map((sweeper) => sweeper.tick()));

    const rows = await prisma.webhookDelivery.findMany({ where: { subscriptionId } });
    const claimed = rows.filter(
      (r) => r.status !== 'PENDING' || (r.nextRetryAt?.getTime() ?? 0) > Date.now()
    );
    // Three sweepers of five cover twelve rows, and none is claimed twice.
    expect(claimed).toHaveLength(12);
    expect(new Set(attempted).size).toBe(attempted.length);
  });
});
