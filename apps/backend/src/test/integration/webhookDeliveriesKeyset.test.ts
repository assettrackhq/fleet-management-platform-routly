/**
 * A webhook subscription's delivery log is read in keyset pages (#497, #554):
 * every delivery once, newest first, ties on created_at broken by id, no total
 * counted, and nothing of another subscription.
 */

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
let subscriptionId: string;
const tripActivityId = randomUUID();

interface Page {
  data: Array<{ id: string; eventId: string | null; activityId: string | null }>;
  nextCursor: string | null;
}

describeIntegration('Webhook deliveries keyset pages', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const tag = randomUUID().slice(0, 8);
    orgId = (await prisma.organization.create({ data: { name: 'Hooks', slug: `hooks-${tag}` } }))
      .id;
    userId = (
      await prisma.user.create({
        data: {
          email: `hooks-${tag}@integration.com`,
          name: 'Hooks',
          role: 'ADMIN',
          organizationId: orgId,
        },
      })
    ).id;
    const make = async (url: string) =>
      (
        await prisma.webhookSubscription.create({
          data: { organizationId: orgId, url, secret: `secret-${tag}` },
        })
      ).id;
    subscriptionId = await make('https://hooks.example.com/a');
    const otherId = await make('https://hooks.example.com/b');
    const tied = new Date('2026-09-01T10:00:00Z');
    const delivery = (subscription: string, i: number) => ({
      organizationId: orgId,
      subscriptionId: subscription,
      eventId: `${tag}-evt-${i}`,
      eventOccurredAt: tied,
      status: i % 2 ? ('DELIVERED' as const) : ('FAILED' as const),
      // Three of them share one instant, so the id has to break the tie.
      createdAt: i < 3 ? tied : new Date(tied.getTime() - i * 60_000),
    });
    await prisma.webhookDelivery.createMany({
      data: [
        ...Array.from({ length: 7 }, (_, i) => delivery(subscriptionId, i)),
        ...Array.from({ length: 2 }, (_, i) => delivery(otherId, i)),
        // A trip delivery: no event, only the activity that closed.
        {
          organizationId: orgId,
          subscriptionId,
          activityId: tripActivityId,
          eventOccurredAt: tied,
          status: 'DELIVERED' as const,
          createdAt: new Date(tied.getTime() - 60 * 60_000),
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  const get = (query: string, id = subscriptionId) =>
    app.inject({
      method: 'GET',
      url: `/v1/admin/webhooks/${id}/deliveries?${query}`,
      headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
    });

  async function walk(limit: number) {
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await get(`limit=${limit}${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.statusCode).toBe(200);
      const body = res.json() as Page;
      expect(body).not.toHaveProperty('pagination');
      seen.push(...body.data.map((d) => d.id));
      cursor = body.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    return { seen, pages };
  }

  it('walks the log once, newest first, and ends with a null cursor', async () => {
    const { seen, pages } = await walk(3);
    expect(pages).toBe(3);
    expect(new Set(seen).size).toBe(8);
    const all = await prisma.webhookDelivery.findMany({
      where: { subscriptionId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    expect(seen).toEqual(all.map((d) => d.id));
  });

  it('answers a whole log in one page with no cursor', async () => {
    const body = (await get('')).json() as Page;
    expect(body.data).toHaveLength(8);
    expect(body.nextCursor).toBeNull();
  });

  it('lists a trip delivery with its activity and no event', async () => {
    const body = (await get('')).json() as Page;
    const trip = body.data.find((d) => d.activityId === tripActivityId);
    expect(trip).toMatchObject({ eventId: null, activityId: tripActivityId });
    expect(body.data.filter((d) => d.eventId !== null)).toHaveLength(7);
  });

  it('refuses a cursor it did not issue', async () => {
    expect((await get('cursor=not-a-cursor')).statusCode).toBe(400);
  });

  it('is a 404 for a subscription that is not there', async () => {
    expect((await get('', randomUUID())).statusCode).toBe(404);
  });
});
