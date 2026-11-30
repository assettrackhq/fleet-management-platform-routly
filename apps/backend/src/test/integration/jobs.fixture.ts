import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export let app: FastifyInstance;
export let prisma: PrismaClient;
export let orgId: string;
export let aliceId: string;
export let bobId: string;

const as = (userId: () => string) => () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': userId(),
  'x-test-role': 'ADMIN',
});
export const alice = as(() => aliceId);
export const bob = as(() => bobId);

export const period = { from: '2026-03-01T00:00:00.000Z', to: '2026-03-02T00:00:00.000Z' };
export const generateBody = {
  kind: 'report.generate',
  input: { reportType: 'OBJECTS', rowGroupBy: 'VEHICLE', ...period },
};

export function registerFixtures() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-jobs' },
      update: {},
      create: { name: 'Jobs', slug: 'test-jobs' },
    });
    orgId = org.id;
    const user = (email: string) =>
      prisma.user.upsert({
        where: { email },
        update: { organizationId: orgId, role: 'ADMIN' },
        create: { email, name: email, role: 'ADMIN', organizationId: orgId },
      });
    aliceId = (await user('jobs-alice@integration.com')).id;
    bobId = (await user('jobs-bob@integration.com')).id;
    await prisma.vehicle.create({
      data: { name: 'Van', plateNumber: 'JOBS-1', organizationId: orgId },
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.job.deleteMany({ where: { organizationId: orgId } });
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });
}

export const create = (payload: unknown, headers = alice()) =>
  app.inject({ method: 'POST', url: '/v1/jobs', headers, payload: payload as object });
export const read = (url: string, headers = alice()) => app.inject({ method: 'GET', url, headers });
