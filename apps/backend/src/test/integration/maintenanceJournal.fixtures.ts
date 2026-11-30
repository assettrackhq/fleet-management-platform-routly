import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll } from 'vitest';

export { describeIntegration } from './support/adminOrgHarness.js';

type Role = 'ADMIN' | 'USER';

export interface JournalCtx {
  app: FastifyInstance;
  prisma: PrismaClient;
  storageDir: string;
  orgId: string;
  otherOrgId: string;
  adminId: string;
  userId: string;
  v1: string;
  v2: string;
  foreignVehicle: string;
  as: (role: Role, org?: () => string) => () => Record<string, string>;
  admin: () => Record<string, string>;
  user: () => Record<string, string>;
  plan: (vehicleId: string, data?: Record<string, unknown>) => ReturnType<typeof createPlan>;
}

const createPlan = (ctx: JournalCtx, vehicleId: string, data: Record<string, unknown>) =>
  ctx.prisma.maintenancePlan.create({
    data: {
      organizationId: ctx.orgId,
      vehicleId,
      name: 'Oil change',
      intervalMeters: 10_000_000,
      intervalDays: 365,
      ...data,
    },
  });

export function upload(fileName: string, body: Buffer) {
  const boundary = '----journalboundary';
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\n` +
      'Content-Type: application/octet-stream\r\n\r\n'
  );
  return {
    payload: Buffer.concat([head, body, Buffer.from(`\r\n--${boundary}--\r\n`)]),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

/** One pair of orgs per part file (`test-maintenance-journal-<part>[-other]`). */
export function useJournalOrgs(part: string): JournalCtx {
  const ctx = {
    as:
      (role: Role, org: () => string = () => ctx.orgId) =>
      () => ({
        'x-test-org-id': org(),
        'x-test-user-id': role === 'ADMIN' ? ctx.adminId : ctx.userId,
        'x-test-role': role,
      }),
    plan: (vehicleId: string, data: Record<string, unknown> = {}) =>
      createPlan(ctx, vehicleId, data),
  } as unknown as JournalCtx; // everything else is filled in by beforeAll
  ctx.admin = ctx.as('ADMIN');
  ctx.user = ctx.as('USER');

  beforeAll(async () => {
    // Attachments land in a throwaway directory, never in the checkout.
    ctx.storageDir = await mkdtemp(path.join(tmpdir(), 'routly-journal-'));
    process.env.STORAGE_DIR = ctx.storageDir;
    const { buildApp } = await import('../../app.js');
    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();
    ctx.prisma = ctx.app.prisma;
    const { prisma } = ctx;

    const [org, other] = await Promise.all(
      [`test-maintenance-journal-${part}`, `test-maintenance-journal-${part}-other`].map((slug) =>
        prisma.organization.upsert({ where: { slug }, update: {}, create: { name: slug, slug } })
      )
    );
    ctx.orgId = org.id;
    ctx.otherOrgId = other.id;

    const people = await Promise.all(
      (['ADMIN', 'USER'] as const).map((role) =>
        prisma.user.upsert({
          where: { email: `journal-${part}-${role.toLowerCase()}@integration.com` },
          update: { organizationId: ctx.orgId, role },
          create: {
            email: `journal-${part}-${role.toLowerCase()}@integration.com`,
            name: role,
            role,
            organizationId: ctx.orgId,
          },
        })
      )
    );
    ctx.adminId = people[0].id;
    ctx.userId = people[1].id;

    const vehicles = await Promise.all(
      [
        { name: 'J1', plateNumber: 'J-1', organizationId: ctx.orgId },
        { name: 'J2', plateNumber: 'J-2', organizationId: ctx.orgId },
        { name: 'JF', plateNumber: 'J-F', organizationId: ctx.otherOrgId },
      ].map((data) => prisma.vehicle.create({ data }))
    );
    [ctx.v1, ctx.v2, ctx.foreignVehicle] = vehicles.map((v) => v.id);
    await prisma.userVehicleGrant.create({
      data: { userId: ctx.userId, vehicleId: ctx.v1, organizationId: ctx.orgId },
    });
  });

  afterAll(async () => {
    if (ctx.prisma) {
      const { prisma } = ctx;
      const orgs = { in: [ctx.orgId, ctx.otherOrgId] };
      await prisma.maintenanceAttachment.deleteMany({ where: { organizationId: orgs } });
      await prisma.maintenanceRecordItem.deleteMany({
        where: { record: { organizationId: orgs } },
      });
      await prisma.maintenanceRecord.deleteMany({ where: { organizationId: orgs } });
      await prisma.maintenancePlan.deleteMany({ where: { organizationId: orgs } });
      await prisma.userVehicleGrant.deleteMany({ where: { organizationId: orgs } });
      await prisma.vehicle.deleteMany({ where: { organizationId: orgs } });
      await prisma.user.deleteMany({ where: { organizationId: orgs } });
      await prisma.organization.deleteMany({ where: { id: orgs } });
    }
    if (ctx.app) await ctx.app.close();
    if (ctx.storageDir) await rm(ctx.storageDir, { recursive: true, force: true });
  });

  return ctx;
}
