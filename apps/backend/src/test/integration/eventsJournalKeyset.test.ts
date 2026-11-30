/**
 * The journal is read in keyset pages (#497, #551): the union of activities,
 * events and alerts walked once, newest first, ties on `begin` broken by id
 * across the three sources, and a cursor it did not issue refused.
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

interface Page {
  data: Array<{ id: string; begin: string }>;
  nextCursor: string | null;
}

describeIntegration('Events journal keyset pages', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const tag = randomUUID().slice(0, 8);
    orgId = (
      await prisma.organization.create({ data: { name: 'Journal keyset', slug: `jk-${tag}` } })
    ).id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'JK-1', organizationId: orgId },
    });
    const tied = new Date('2026-09-01T10:00:00Z');
    const minute = (i: number) => new Date(tied.getTime() - i * 60_000);
    // Three rows of each source share one instant, so the id has to break the tie.
    await prisma.activity.createMany({
      data: Array.from({ length: 4 }, (_, i) => ({
        organizationId: orgId,
        vehicleId: vehicle.id,
        type: 'parking',
        partition: `p${i}`,
        begin: i < 3 ? tied : minute(i),
        end: new Date((i < 3 ? tied : minute(i)).getTime() + 60_000),
      })),
    });
    await prisma.alert.createMany({
      data: Array.from({ length: 4 }, (_, i) => ({
        organizationId: orgId,
        vehicleId: vehicle.id,
        type: 'SPEEDING',
        title: `a${i}`,
        message: 'm',
        eventId: `${tag}-alert-${i}`,
        eventOccurredAt: tied,
        dedupeKey: `${tag}-${i}`,
        dedupeUntil: tied,
        timestamp: i < 3 ? tied : minute(i + 5),
      })),
    });
    await prisma.event.createMany({
      data: Array.from({ length: 4 }, (_, i) => ({
        organizationId: orgId,
        vehicleId: vehicle.id,
        type: 'BRAKING',
        dedupeKey: `${tag}-${i}`,
        timestamp: i < 3 ? tied : minute(i + 10),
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
      url: `/v1/events/journal?${query}`,
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
    });

  async function walk(query: string, limit: number) {
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await get(`limit=${limit}${query}${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.statusCode).toBe(200);
      const body = res.json() as Page;
      expect(body).not.toHaveProperty('pagination');
      seen.push(...body.data.map((row) => row.id));
      cursor = body.nextCursor;
      pages += 1;
    } while (cursor && pages < 20);
    return { seen, pages };
  }

  it('walks the union once, in the same order as one big page', async () => {
    const whole = (await get('limit=200')).json() as Page;
    const { seen, pages } = await walk('', 5);
    expect(whole.data).toHaveLength(12);
    expect(pages).toBe(3);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toEqual(whole.data.map((row) => row.id));
    const begins = whole.data.map((row) => Date.parse(row.begin));
    expect(begins).toEqual([...begins].sort((a, b) => b - a));
  });

  it('keeps the filters on every page', async () => {
    const { seen } = await walk('&sources=alert', 2);
    expect(seen).toHaveLength(4);
  });

  it('refuses a cursor it did not issue', async () => {
    expect((await get('cursor=not-a-cursor')).statusCode).toBe(400);
    const forged = Buffer.from(
      JSON.stringify({ at: '2026-09-01T10:00:00.000Z', id: 'x' }),
      'utf8'
    ).toString('base64url');
    expect((await get(`cursor=${forged}`)).statusCode).toBe(400);
  });
});
