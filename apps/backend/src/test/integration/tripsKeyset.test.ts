/**
 * The trip list is read in keyset pages (#550): every trip once, newest first
 * with ties on the start broken by id, and no total counted. A sorted column
 * pages the same way, and a cursor is good only under the sort that made it.
 */

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

interface Body {
  data: Array<{ id: string; startTime: string; distance: number }>;
  nextCursor: string | null;
}

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;

describeIntegration('Trips keyset pages', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const tag = randomUUID().slice(0, 8);
    orgId = (await prisma.organization.create({ data: { name: 'Trips', slug: `trips-${tag}` } }))
      .id;
    // A vehicle starts one trip at a time, so the tied trips need a vehicle each.
    const vehicles = await Promise.all(
      Array.from({ length: 3 }, (_, i) =>
        prisma.vehicle.create({
          data: { name: `Truck ${i}`, plateNumber: `K${i}-${tag}`, organizationId: orgId },
        })
      )
    );
    const tied = new Date('2026-09-01T10:00:00Z');
    await tripRows(prisma).createMany({
      data: Array.from({ length: 7 }, (_, i) => {
        // Three of them start at one instant, so the id has to break the tie.
        const startTime = i < 3 ? tied : new Date(tied.getTime() - i * 3_600_000);
        return {
          organizationId: orgId,
          vehicleId: (vehicles[i] ?? vehicles[0]).id,
          startTime,
          endTime: new Date(startTime.getTime() + 1_800_000),
          distance: 10 + i,
          duration: 1800,
          maxSpeed: 80,
          avgSpeed: 40,
        };
      }),
    });
  });

  afterAll(async () => {
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  const get = (query: string) =>
    app.inject({
      method: 'GET',
      url: `/v1/trips?${query}`,
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
    });

  async function walk(query: string) {
    const rows: Body['data'] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await get(`${query}&limit=3${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.statusCode).toBe(200);
      const body = res.json() as Body;
      expect(body).not.toHaveProperty('pagination');
      rows.push(...body.data);
      cursor = body.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    return { rows, pages };
  }

  it('walks the logbook once, newest first, and ends with a null cursor', async () => {
    const { rows, pages } = await walk('sort=startTime&dir=desc');
    expect(pages).toBe(3);
    expect(new Set(rows.map((r) => r.id)).size).toBe(7);
    const all = await prisma.activity.findMany({
      where: { organizationId: orgId, type: 'trip' },
      orderBy: [{ begin: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });
    expect(rows.map((r) => r.id)).toEqual(all.map((r) => r.id));
  });

  it('pages a chosen sort once each, in order, and ends with a null cursor', async () => {
    const { rows, pages } = await walk('sort=distance&dir=asc');
    expect(pages).toBe(3);
    expect(rows.map((r) => r.distance)).toEqual([10, 11, 12, 13, 14, 15, 16]);
  });

  it('refuses a cursor it did not issue, or one made under another sort', async () => {
    expect((await get('cursor=not-a-cursor')).statusCode).toBe(400);
    expect((await get('sort=distance&cursor=not-a-cursor')).statusCode).toBe(400);

    const newest = (await get('limit=3')).json() as Body;
    expect(newest.nextCursor).not.toBeNull();
    expect((await get(`sort=distance&cursor=${newest.nextCursor}`)).statusCode).toBe(400);

    const byDistance = (await get('sort=distance&limit=3')).json() as Body;
    expect((await get(`cursor=${byDistance.nextCursor}`)).statusCode).toBe(400);
  });
});
