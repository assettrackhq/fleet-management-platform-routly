/**
 * Shared setup for the MAINTENANCE report tests: an organisation (named by the
 * slug each part passes), an admin on Stockholm time, a driver, a live, a pool
 * and a retired vehicle, trips, plans and costed records.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect } from 'vitest';
import { tripRows } from '../tripRows.js';

interface ReportState {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  adminId: string;
  driverId: string;
  assigned: string;
}

export const report = {} as ReportState;

interface Row {
  id: string;
  name: string;
  currency: string | null;
  plans: number | null;
  overdue: number | null;
  costTotal: number;
  date: string | null;
}

const DAY = 86_400_000;

export async function generate(rowGroupBy: string, extra: Record<string, unknown> = {}) {
  const response = await report.app.inject({
    method: 'POST',
    url: '/v1/reports/generate',
    headers: {
      'x-test-org-id': report.orgId,
      'x-test-user-id': report.adminId,
      'x-test-role': 'ADMIN',
    },
    payload: {
      reportType: 'MAINTENANCE',
      rowGroupBy,
      eventTypes: [],
      columns: [],
      from: '2026-09-01T00:00:00.000Z',
      to: '2026-09-30T00:00:00.000Z',
      ...extra,
    },
  });
  expect(response.statusCode).toBe(200);
  return JSON.parse(response.body) as { rows: Row[]; totals: Record<string, number> };
}

export function maintenanceReportFixture(slug: string) {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    report.app = app;
    await app.ready();
    const { prisma } = app;
    report.prisma = prisma;

    const org = await prisma.organization.upsert({
      where: { slug },
      update: {},
      create: { name: 'Maintenance Report', slug },
    });
    const orgId = org.id;
    report.orgId = orgId;
    const email = `${slug}-admin@integration.com`;
    const admin = await prisma.user.upsert({
      where: { email },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: { email, name: 'Admin', role: 'ADMIN', organizationId: orgId },
    });
    const adminId = admin.id;
    report.adminId = adminId;
    await prisma.userPreferences.upsert({
      where: { userId: adminId },
      update: { timezone: 'Europe/Stockholm' },
      create: { organizationId: orgId, userId: adminId, timezone: 'Europe/Stockholm' },
    });
    const driver = await prisma.driver.create({ data: { name: 'Dana', organizationId: orgId } });
    const driverId = driver.id;
    report.driverId = driverId;
    const [mine, other, retired] = await Promise.all([
      prisma.vehicle.create({
        data: { name: 'Assigned', plateNumber: 'MR-1', organizationId: orgId },
      }),
      prisma.vehicle.create({ data: { name: 'Pool', plateNumber: 'MR-2', organizationId: orgId } }),
      prisma.vehicle.create({
        data: {
          name: 'Retired',
          plateNumber: 'MR-3',
          organizationId: orgId,
          archivedAt: new Date(),
        },
      }),
    ]);
    const assigned = mine.id;
    report.assigned = assigned;
    await prisma.driverAssignment.create({
      data: { organizationId: orgId, vehicleId: mine.id, driverId, beganAt: new Date(0) },
    });

    // Kilometres on a live vehicle and on a retired one with no work logged:
    // the retired one is out of the report on every axis.
    const trip = (vehicleId: string, distance: number) => ({
      organizationId: orgId,
      vehicleId,
      startTime: new Date('2026-09-12T08:00:00Z'),
      endTime: new Date('2026-09-12T09:00:00Z'),
      distance,
      duration: 3600,
      maxSpeed: 90,
      avgSpeed: 60,
    });
    await tripRows(prisma).createMany({
      data: [trip(assigned, 120), trip(retired.id, 75)],
    });

    // Every plan is a month past due; only the enabled one on a live vehicle counts.
    const overdue = { intervalDays: 30, lastServiceAt: new Date(Date.now() - 60 * DAY) };
    await prisma.maintenancePlan.createMany({
      data: [
        { organizationId: orgId, vehicleId: assigned, name: 'Oil', ...overdue },
        { organizationId: orgId, vehicleId: assigned, name: 'Off', isEnabled: false, ...overdue },
        { organizationId: orgId, vehicleId: retired.id, name: 'Gone', ...overdue },
      ],
    });
    const record = (vehicleId: string, cost: string, currency: string, performedAt: string) => ({
      organizationId: orgId,
      vehicleId,
      name: 'Service',
      performedAt: new Date(performedAt),
      cost,
      currency,
      createdById: adminId,
    });
    await prisma.maintenanceRecord.createMany({
      data: [
        // 22:30 UTC on the 10th is half past midnight on the 11th in Stockholm.
        record(assigned, '0.10', 'EUR', '2026-09-10T22:30:00Z'),
        record(assigned, '0.20', 'EUR', '2026-09-12T10:00:00Z'),
        record(assigned, '500.00', 'SEK', '2026-09-12T10:00:00Z'),
        record(other.id, '40.00', 'EUR', '2026-09-12T10:00:00Z'),
      ],
    });
  });

  afterAll(async () => {
    const { app, prisma, orgId } = report;
    if (!prisma) return;
    await prisma.maintenanceRecord.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenancePlan.deleteMany({ where: { organizationId: orgId } });
    await tripRows(prisma).deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.driver.deleteMany({ where: { organizationId: orgId } });
    await prisma.userPreferences.deleteMany({ where: { User: { organizationId: orgId } } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });
}
