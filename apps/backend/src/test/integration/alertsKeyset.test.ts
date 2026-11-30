/**
 * The alerts list is read in keyset pages (#497, #552): every alert once, newest
 * first, ties on the timestamp broken by id, filters kept, and no total counted.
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

interface Page {
  data: Array<{ id: string }>;
  nextCursor: string | null;
  counts: Record<string, number>;
}

describeIntegration('Alerts keyset pages', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const tag = randomUUID().slice(0, 8);
    orgId = (await prisma.organization.create({ data: { name: 'Alerts', slug: `alerts-${tag}` } }))
      .id;
    userId = (
      await prisma.user.create({
        data: {
          email: `alerts-${tag}@integration.com`,
          name: 'Alerts',
          role: 'ADMIN',
          organizationId: orgId,
        },
      })
    ).id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'KEY-1', organizationId: orgId },
    });
    const tied = new Date('2026-09-01T10:00:00Z');
    await prisma.alert.createMany({
      data: Array.from({ length: 7 }, (_, i) => ({
        organizationId: orgId,
        vehicleId: vehicle.id,
        type: 'SPEEDING',
        title: `a${i}`,
        message: 'm',
        eventId: `${tag}-evt-${i}`,
        eventOccurredAt: tied,
        dedupeKey: `${tag}-${i}`,
        dedupeUntil: tied,
        status: i % 2 ? ('RESOLVED' as const) : ('NEW' as const),
        // Three of them share one instant, so the id has to break the tie.
        timestamp: i < 3 ? tied : new Date(tied.getTime() - i * 60_000),
      })),
    });
  });

  afterAll(async () => {
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  const get = (query: string) =>
    app.inject({
      method: 'GET',
      url: `/v1/alerts?${query}`,
      headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
    });

  async function walk(query: string, limit: number) {
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    let counts: Record<string, number> = {};
    do {
      const res = await get(`limit=${limit}${query}${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.statusCode).toBe(200);
      const body = res.json() as Page;
      expect(body).not.toHaveProperty('pagination');
      seen.push(...body.data.map((a) => a.id));
      cursor = body.nextCursor;
      counts = body.counts;
      pages += 1;
    } while (cursor && pages < 10);
    return { seen, pages, counts };
  }

  it('walks the list once, newest first, and ends with a null cursor', async () => {
    const { seen, pages } = await walk('', 3);
    expect(pages).toBe(3);
    expect(new Set(seen).size).toBe(7);
    const all = await prisma.alert.findMany({
      where: { organizationId: orgId },
      orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
    });
    expect(seen).toEqual(all.map((a) => a.id));
  });

  it('keeps the filters on every page, and the tab counts whole', async () => {
    const { seen, counts } = await walk('&status=NEW', 2);
    const open = await prisma.alert.findMany({
      where: { organizationId: orgId, status: 'NEW' },
      orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
    });
    expect(seen).toEqual(open.map((a) => a.id));
    expect(counts).toEqual({ NEW: 4, RESOLVED: 3 });
  });

  it('refuses a cursor it did not issue', async () => {
    expect((await get('cursor=not-a-cursor')).statusCode).toBe(400);
  });
});
