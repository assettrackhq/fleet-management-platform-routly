/**
 * The query-counting helper against a real database, and the first budget held
 * with it: a trip list is a count and a page, two queries however many trips.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tripSort } from '../../routes/trips/listSort.js';
import { listTripPage } from '../../services/trips/list.js';
import { countQueries, expectQueryBudget } from '../queryBudget.js';
import { tripRows } from '../tripRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.CLICKHOUSE_MOCK = 'false';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;

describeIntegration('expectQueryBudget', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-query-budget' },
      update: {},
      create: { name: 'Query budget', slug: 'test-query-budget' },
    });
    orgId = org.id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'QB-1', organizationId: orgId },
    });
    await tripRows(prisma).createMany({
      data: Array.from({ length: 30 }, (_, i) => ({
        organizationId: orgId,
        vehicleId: vehicle.id,
        startTime: new Date(Date.UTC(2026, 8, 1 + i, 8)),
        endTime: new Date(Date.UTC(2026, 8, 1 + i, 9)),
        distance: 10,
        duration: 3600,
        maxSpeed: 80,
        avgSpeed: 40,
      })),
    });
  });

  afterAll(async () => {
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  const page = (client: PrismaClient, take: number) =>
    listTripPage(client, { Vehicle: { organizationId: orgId } }, tripSort('startTime', 'desc'), {
      limit: take,
    });

  it('holds a trip list to one page read, whatever the page size', async () => {
    for (const take of [5, 30]) {
      const { trips } = await expectQueryBudget(prisma, (client) => page(client, take), 1);
      expect(trips).toHaveLength(take);
    }
  });

  it('names the operations when the budget is exceeded', async () => {
    const loop = (client: PrismaClient) =>
      Promise.all([1, 2, 3].map(() => client.vehicle.count({ where: { organizationId: orgId } })));
    await expect(expectQueryBudget(prisma, loop, 2)).rejects.toThrow(
      /3 operations, at most 2 allowed[\s\S]*Vehicle\.count/
    );
  });

  it('counts raw queries too', async () => {
    const { queries, operations } = await countQueries(
      prisma,
      (client) => client.$queryRaw`SELECT 1`
    );
    expect(queries).toBe(1);
    expect(operations).toEqual(['$queryRaw']);
  });
});
