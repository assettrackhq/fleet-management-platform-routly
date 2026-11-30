/**
 * The inbox is read in keyset pages (#497): every notification once, newest
 * first, with ties on the timestamp broken by id and no total counted.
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

describeIntegration('Notifications keyset pages', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const tag = randomUUID().slice(0, 8);
    orgId = (await prisma.organization.create({ data: { name: 'Inbox', slug: `inbox-${tag}` } }))
      .id;
    userId = (
      await prisma.user.create({
        data: {
          email: `inbox-${tag}@integration.com`,
          name: 'Inbox',
          role: 'ADMIN',
          organizationId: orgId,
        },
      })
    ).id;
    const tied = new Date('2026-09-01T10:00:00Z');
    await prisma.notification.createMany({
      data: Array.from({ length: 7 }, (_, i) => ({
        organizationId: orgId,
        userId,
        type: 'SPEEDING',
        title: `n${i}`,
        message: 'm',
        severity: 'INFO' as const,
        // Three of them share one instant, so the id has to break the tie.
        createdAt: i < 3 ? tied : new Date(tied.getTime() - i * 60_000),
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
      url: `/v1/notifications?${query}`,
      headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
    });

  it('walks the inbox once, newest first, and ends with a null cursor', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await get(`limit=3${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.statusCode).toBe(200);
      const body = res.json() as { data: Array<{ id: string }>; nextCursor: string | null };
      expect(body).not.toHaveProperty('pagination');
      seen.push(...body.data.map((n) => n.id));
      cursor = body.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);

    expect(pages).toBe(3);
    expect(new Set(seen).size).toBe(7);
    const all = await prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    expect(seen).toEqual(all.map((n) => n.id));
  });

  it('refuses a cursor it did not issue', async () => {
    expect((await get('cursor=not-a-cursor')).statusCode).toBe(400);
  });
});
