/**
 * The audit trail is read in keyset pages (#497, #553): every row once, newest
 * first, ties on created_at broken by id, filters kept, rows from before an
 * organisation could be attributed (null organization_id) merged in order, and
 * no total counted. The list has no user-chosen sort, so there is no sort key.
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
let tag: string;

interface Page {
  data: Array<{ id: string }>;
  nextCursor: string | null;
}

describeIntegration('Audit trail keyset pages', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    tag = randomUUID().slice(0, 8);
    orgId = (await prisma.organization.create({ data: { name: 'Audit', slug: `audit-${tag}` } }))
      .id;
    userId = (
      await prisma.user.create({
        data: {
          email: `audit-${tag}@integration.com`,
          name: 'Audit',
          role: 'SUPER_ADMIN',
          organizationId: orgId,
        },
      })
    ).id;
    const tied = new Date('2026-09-01T10:00:00Z');
    await prisma.auditLog.createMany({
      data: Array.from({ length: 9 }, (_, i) => ({
        // Two rows predate organisations; they are read with the tenant's own.
        organizationId: i === 2 || i === 5 ? null : orgId,
        action: i % 2 ? `test.${tag}.b` : `test.${tag}.a`,
        result: i % 3 ? 'success' : 'failure',
        // Four rows share one instant, so the id has to break the tie.
        createdAt: i < 4 ? tied : new Date(tied.getTime() - i * 60_000),
      })),
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { action: { startsWith: `test.${tag}.` } } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  const get = (query: string) =>
    app.inject({
      method: 'GET',
      url: `/v1/admin/audit?${query}`,
      headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'SUPER_ADMIN' },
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
    } while (cursor && pages < 100);
    return { seen, pages };
  }

  const reference = async (extra: object = {}) =>
    (
      await prisma.auditLog.findMany({
        where: { OR: [{ organizationId: orgId }, { organizationId: null }], ...extra },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      })
    ).map((row) => row.id);

  it('walks the trail once, newest first, and ends with a null cursor', async () => {
    const total = (await reference()).length;
    expect(total).toBeGreaterThanOrEqual(9);
    const { seen, pages } = await walk('', 4);
    expect(pages).toBe(Math.ceil(total / 4));
    expect(new Set(seen).size).toBe(total);
    expect(seen).toEqual(await reference());
  });

  it('merges the rows without an organisation in order, on a page of one', async () => {
    const { seen } = await walk(`&action=test.${tag}.a`, 1);
    expect(seen).toEqual(await reference({ action: `test.${tag}.a` }));
    expect(seen).toHaveLength(5);
  });

  it('keeps the filters on every page', async () => {
    const { seen } = await walk(`&result=failure&action=test.${tag}.a`, 2);
    expect(seen).toEqual(await reference({ action: `test.${tag}.a`, result: 'failure' }));
    const to = new Date('2026-09-01T09:58:30Z').toISOString();
    const range = await walk(`&action=test.${tag}.b&to=${encodeURIComponent(to)}`, 2);
    expect(range.seen).toEqual(
      await reference({ action: `test.${tag}.b`, createdAt: { lte: new Date(to) } })
    );
  });

  it('refuses a cursor it did not issue', async () => {
    expect((await get('cursor=not-a-cursor')).statusCode).toBe(400);
  });
});
