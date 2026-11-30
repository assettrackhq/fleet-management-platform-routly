import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let vehicleId: string;

const DAY = 86_400_000;
const DOCUMENT_TYPES = { in: ['DOCUMENT_EXPIRING', 'DOCUMENT_EXPIRED'] };

/**
 * The document expiry watch: a vehicle with one date inside the 30-day
 * horizon and one far beyond it is warned about the near one only, once per
 * date — and "once" holds without the in-app rows the old dedupe read back.
 */
describeIntegration('Maintenance document watch', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-maintenance-documents' },
      update: {},
      create: { name: 'Maintenance Documents', slug: 'test-maintenance-documents' },
    });
    orgId = org.id;
    await prisma.user.upsert({
      where: { email: 'maint-docs-admin@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'maint-docs-admin@integration.com',
        name: 'Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        name: 'Van',
        plateNumber: 'MD-1',
        organizationId: orgId,
        insuranceExpiry: new Date(Date.now() + 10 * DAY),
        inspectionExpiry: new Date(Date.now() + 200 * DAY),
      },
    });
    vehicleId = vehicle.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.maintenanceDocumentAlert.deleteMany({ where: { organizationId: orgId } });
    await prisma.notification.deleteMany({ where: { User: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });

  const notifications = () =>
    prisma.notification.findMany({
      where: { User: { organizationId: orgId }, type: DOCUMENT_TYPES },
    });

  it('warns about the near date only, and once', async () => {
    await app.runMaintenanceReminders({ force: true });
    const first = await notifications();
    expect(first).toHaveLength(1);
    expect(first[0].message).toContain('insurance');

    await app.runMaintenanceReminders({ force: true });
    expect(await notifications()).toHaveLength(1);
  });

  it('stays quiet after its notifications are deleted', async () => {
    await prisma.notification.deleteMany({ where: { User: { organizationId: orgId } } });
    await app.runMaintenanceReminders({ force: true });
    expect(await notifications()).toHaveLength(0);
    expect(await prisma.maintenanceDocumentAlert.count({ where: { organizationId: orgId } })).toBe(
      1
    );
  });

  it('warns again when the date is edited', async () => {
    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { insuranceExpiry: new Date(Date.now() + 12 * DAY) },
    });
    await app.runMaintenanceReminders({ force: true });
    expect(await notifications()).toHaveLength(1);
  });
});
