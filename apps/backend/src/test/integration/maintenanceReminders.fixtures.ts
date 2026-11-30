/**
 * Shared setup for the maintenance reminder tests: the app, an organisation and
 * an admin per part (named by the slug each part passes, so parallel parts never
 * share rows), and the builders and readers the cases use.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect } from 'vitest';

interface RemindersState {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  adminId: string;
}

export const reminders = {} as RemindersState;

export const KM = 1000;
export const DAY_MS = 86_400_000;

export const headers = () => ({
  'x-test-org-id': reminders.orgId,
  'x-test-user-id': reminders.adminId,
  'x-test-role': 'ADMIN',
});

export async function setOdometer(vehicleId: string, km: number) {
  const { prisma, orgId } = reminders;
  await prisma.vehicleAccumulator.upsert({
    where: { vehicleId_kind: { vehicleId, kind: 'ODOMETER' } },
    update: { raw: km * KM, offset: 0 },
    create: { organizationId: orgId, vehicleId, kind: 'ODOMETER', raw: km * KM, offset: 0 },
  });
}

export async function vehicle(name: string, odometerKm: number | null) {
  const { prisma, orgId } = reminders;
  const row = await prisma.vehicle.create({
    data: { name, plateNumber: `MR-${name}`, organizationId: orgId },
  });
  if (odometerKm !== null) await setOdometer(row.id, odometerKm);
  return row.id;
}

export async function createPlan(payload: Record<string, unknown>) {
  const response = await reminders.app.inject({
    method: 'POST',
    url: '/v1/maintenance/plans',
    headers: headers(),
    payload,
  });
  expect(response.statusCode).toBe(201);
  return JSON.parse(response.body) as { id: string; lastServiceKm: number | null };
}

export async function audited(action: string, targetId: string) {
  // The audit write is deliberately not awaited by the route.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const row = await reminders.prisma.auditLog.findFirst({ where: { action, targetId } });
    if (row) return row;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`No ${action} audit row for ${targetId}`);
}

export function remindersFixture(slug: string) {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    reminders.app = app;
    await app.ready();
    const { prisma } = app;
    reminders.prisma = prisma;

    const org = await prisma.organization.upsert({
      where: { slug },
      update: {},
      create: { name: 'Maintenance reminders', slug },
    });
    reminders.orgId = org.id;
    const email = `${slug}-admin@integration.com`;
    const admin = await prisma.user.upsert({
      where: { email },
      update: { organizationId: org.id, role: 'ADMIN' },
      create: { email, name: 'Admin', role: 'ADMIN', organizationId: org.id },
    });
    reminders.adminId = admin.id;
  });

  afterAll(async () => {
    const { app, prisma, orgId, adminId } = reminders;
    if (!prisma) return;
    await prisma.alert.deleteMany({ where: { organizationId: orgId } });
    await prisma.eventAction.deleteMany({ where: { organizationId: orgId } });
    await prisma.notification.deleteMany({ where: { userId: adminId } });
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenanceRecord.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenancePlan.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicleAccumulator.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });
}
