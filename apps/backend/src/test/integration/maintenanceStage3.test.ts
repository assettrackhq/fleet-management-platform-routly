import { inflateSync } from 'node:zlib';
import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { systemEventTypeId } from './eventTypeFixture.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

/** Every Flate stream of a PDF, inflated and joined: fonts' maps live there. */
function inflatedStreams(pdf: Buffer): string {
  const raw = pdf.toString('latin1');
  const parts: string[] = [];
  let at = raw.indexOf('stream\n');
  while (at !== -1) {
    const start = at + 'stream\n'.length;
    const end = raw.indexOf('endstream', start);
    if (end === -1) break;
    try {
      parts.push(inflateSync(pdf.subarray(start, end)).toString('latin1'));
    } catch {
      // Not every stream is Flate: images and the odd raw one stay out.
    }
    at = raw.indexOf('stream\n', end + 'endstream'.length);
  }
  return parts.join('\n');
}

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let adminId: string;
let vehicleId: string;

const adminHeaders = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': adminId,
  'x-test-role': 'ADMIN',
});

/**
 * Stage 3 acceptance: a webhook rule on MAINTENANCE_OVERDUE gets its delivery
 * on a forced reminder run, the journal export opens in Excel, and the PDF
 * renders in Roboto with the Cyrillic mapped (a WinAnsi font would print
 * garbage).
 */
describeIntegration('Maintenance stage 3', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-maintenance-stage-3' },
      update: {},
      create: { name: 'Maintenance 3', slug: 'test-maintenance-stage-3' },
    });
    orgId = org.id;

    const admin = await prisma.user.upsert({
      where: { email: 'maint3-admin@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'maint3-admin@integration.com',
        name: 'Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    adminId = admin.id;

    const vehicle = await prisma.vehicle.create({
      data: { name: 'Газель', plateNumber: 'M3-1', organizationId: orgId },
    });
    vehicleId = vehicle.id;
    await prisma.vehicleAccumulator.create({
      data: { organizationId: orgId, vehicleId, kind: 'ODOMETER', raw: 100_000_000, offset: 0 },
    });
    await prisma.maintenancePlan.create({
      data: {
        organizationId: orgId,
        vehicleId,
        name: 'Замена масла',
        intervalMeters: 10_000_000,
        // Made at 85,000 km: a plan with no origin takes its snapshot from the
        // first reading instead of counting from zero, and would not be due.
        lastServiceMeters: 85_000_000,
        originMeters: 85_000_000,
      },
    });
    await prisma.maintenanceRecord.create({
      data: {
        organizationId: orgId,
        vehicleId,
        name: 'Замена масла',
        performedAt: new Date('2026-09-01T10:00:00Z'),
        odometerMeters: 99_000_000,
        cost: '312.40',
        currency: 'EUR',
        vendor: 'Автосервис',
      },
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.webhookDelivery.deleteMany({ where: { subscription: { organizationId: orgId } } });
    await prisma.webhookSubscription.deleteMany({ where: { organizationId: orgId } });
    await prisma.alertDelivery.deleteMany({ where: { Alert: { organizationId: orgId } } });
    await prisma.alert.deleteMany({ where: { organizationId: orgId } });
    await prisma.eventAction.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenanceRecord.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenancePlan.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicleAccumulator.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });

  it('delivers a webhook on MAINTENANCE_OVERDUE when reminders run forced', async () => {
    await prisma.eventAction.create({
      data: {
        organizationId: orgId,
        name: 'Overdue service',
        eventTypeId: await systemEventTypeId(prisma, 'maintenance_overdue'),
        notifyWebhook: true,
      },
    });
    await prisma.webhookSubscription.create({
      data: {
        organizationId: orgId,
        url: 'http://127.0.0.1:9/maintenance-hook',
        secret: 'test',
        eventTypeFilters: ['MAINTENANCE_OVERDUE'],
      },
    });

    await app.runMaintenanceReminders({ force: true });

    // The pipeline marks the WEBHOOK delivery SENT when a subscription
    // matches; the HTTP itself leaves through the outbound pipeline later.
    const marked = await prisma.alertDelivery.findMany({
      where: {
        channel: 'WEBHOOK',
        status: 'SENT',
        Alert: { organizationId: orgId },
      },
    });
    expect(marked.length).toBeGreaterThanOrEqual(1);
  });

  it('exports the journal as xlsx', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/maintenance/records/export?format=xlsx',
      headers: adminHeaders(),
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('spreadsheetml');
    expect(response.headers['content-disposition']).toContain('.xlsx');
    // That Excel can open the bytes is pinned where the bytes are built
    // (services/export), because inject hands back a string here.
    expect(response.body.length).toBeGreaterThan(0);
  });

  it('renders the journal as PDF', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/maintenance/records/export?format=pdf',
      headers: adminHeaders(),
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('application/pdf');
    const pdf = response.rawPayload;
    expect(pdf.subarray(0, 4).toString('latin1')).toBe('%PDF');
    // The font is Roboto, and its ToUnicode map carries the Cyrillic of
    // "Замена масла": З is U+0417. A WinAnsi font has no such entry.
    expect(pdf.toString('latin1')).toMatch(/\/BaseFont \/[A-Z]{6}\+Roboto/);
    expect(inflatedStreams(pdf)).toMatch(/<0417>/i);
  });
});
