/**
 * The maintenance journal is read in keyset pages (#555): every record once, in
 * the order of the chosen column with ties broken by id, and no total counted.
 * Each sortable column pages both ways; a cursor is good only under the sort
 * that made it; a column the journal does not sort by is a 400.
 */

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JOURNAL_SORTS, type JournalSort } from '../../routes/maintenance/records.sort.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;
const HOUR = 3_600_000;

interface Body {
  data: Array<{ id: string }>;
  nextCursor: string | null;
}

/**
 * Lower-case ASCII names, so the database collation and JS agree. Rows 3 and 5
 * tie on the odometer, the hours, the vendor and the cost; 1 and 6 on the
 * odometer, the hours, the vendor and the name; 2, 3 and 4 on the day.
 */
const SEED = [
  { name: 'brakes', day: 1, odo: 300_000, hrs: 100, vendor: 'zeta', cost: 500 },
  { name: 'oil', day: 2, odo: 100_000, hrs: 300, vendor: 'alpha', cost: 100 },
  { name: 'tyres', day: 3, odo: null, hrs: null, vendor: null, cost: null },
  { name: 'wash', day: 3, odo: 200_000, hrs: 200, vendor: 'beta', cost: 300 },
  { name: 'service', day: 3, odo: null, hrs: null, vendor: null, cost: null },
  { name: 'inspection', day: 6, odo: 200_000, hrs: 200, vendor: 'beta', cost: 300 },
  { name: 'oil', day: 7, odo: 100_000, hrs: 300, vendor: 'alpha', cost: 100.5 },
];
type Seed = (typeof SEED)[number];

const idOf = (index: number) => `01900000-0555-7000-8000-${String(index).padStart(12, '0')}`;

const VALUE: Record<JournalSort, (row: Seed) => number | string | null> = {
  performedAt: (row) => row.day,
  service: (row) => row.name,
  odometer: (row) => row.odo,
  engineHours: (row) => row.hrs,
  performer: (row) => row.vendor,
  cost: (row) => row.cost,
};

/** The expected order, worked out here and not by the code under test. */
function expected(sort: JournalSort, dir: 'asc' | 'desc') {
  const sign = dir === 'asc' ? 1 : -1;
  const compare = (a: number | string, b: number | string) => (a < b ? -1 : a > b ? 1 : 0);
  return SEED.map((row, index) => ({ index, value: VALUE[sort](row) }))
    .filter((row): row is { index: number; value: number | string } => row.value !== null)
    .sort((a, b) => sign * (compare(a.value, b.value) || compare(idOf(a.index), idOf(b.index))))
    .map((row) => idOf(row.index));
}

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;

describeIntegration('Maintenance records keyset pages', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const tag = randomUUID().slice(0, 8);
    orgId = (
      await prisma.organization.create({ data: { name: 'Records', slug: `records-${tag}` } })
    ).id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: `M-${tag}`, organizationId: orgId },
    });
    await prisma.maintenanceRecord.createMany({
      data: SEED.map((row, index) => ({
        id: idOf(index),
        organizationId: orgId,
        vehicleId: vehicle.id,
        name: row.name,
        performedAt: new Date(`2026-08-0${row.day}T10:00:00.000Z`),
        odometerMeters: row.odo,
        engineSeconds: row.hrs === null ? null : row.hrs * HOUR,
        vendor: row.vendor,
        cost: row.cost,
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
      url: `/v1/maintenance/records?${query}`,
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
    });

  async function walk(query: string, limit = 3) {
    const ids: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await get(`${query}&limit=${limit}${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.statusCode, query).toBe(200);
      const body = res.json() as Body;
      expect(body).not.toHaveProperty('meta');
      ids.push(...body.data.map((row) => row.id));
      cursor = body.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    return { ids, pages };
  }

  it('walks the journal once, newest work first, and ends with a null cursor', async () => {
    const { ids, pages } = await walk('');
    expect(pages).toBe(3);
    expect(ids).toEqual(expected('performedAt', 'desc'));
    expect(new Set(ids).size).toBe(SEED.length);
  });

  it('pages every sortable column in both directions, once each, in order', async () => {
    for (const sort of JOURNAL_SORTS) {
      for (const dir of ['asc', 'desc'] as const) {
        const { ids } = await walk(`sort=${sort}&dir=${dir}`);
        expect(ids, `${sort}/${dir}`).toEqual(expected(sort, dir));
      }
    }
  });

  it('lists a nullable sort without the records that have no value', async () => {
    const { ids } = await walk('sort=odometer&dir=asc');
    expect(ids).toHaveLength(5);
    expect(ids).not.toContain(idOf(2));
  });

  it('refuses a cursor it did not issue, or one made under another sort', async () => {
    expect((await get('cursor=not-a-cursor')).statusCode).toBe(400);
    expect((await get('sort=cost&cursor=not-a-cursor')).statusCode).toBe(400);

    const newest = (await get('limit=3')).json() as Body;
    expect(newest.nextCursor).not.toBeNull();
    expect((await get(`sort=cost&cursor=${newest.nextCursor}`)).statusCode).toBe(400);

    const byCost = (await get('sort=cost&limit=3')).json() as Body;
    expect((await get(`cursor=${byCost.nextCursor}`)).statusCode).toBe(400);
  });

  it('answers 400 for vehicle, which the journal does not sort by, and for an unknown key', async () => {
    expect((await get('sort=vehicle')).statusCode).toBe(400);
    expect((await get('sort=bogus')).statusCode).toBe(400);
  });
});
