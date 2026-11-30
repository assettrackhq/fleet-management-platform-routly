import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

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
 * The journal PDF with the receipts behind it: their pages after the
 * journal's, and only for a manager.
 */
describeIntegration('Maintenance export receipts', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-maintenance-receipts' },
      update: {},
      create: { name: 'Maintenance Receipts', slug: 'test-maintenance-receipts' },
    });
    orgId = org.id;
    const admin = await prisma.user.upsert({
      where: { email: 'maint-receipts-admin@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'maint-receipts-admin@integration.com',
        name: 'Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    adminId = admin.id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'MX-1', organizationId: orgId },
    });
    vehicleId = vehicle.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.maintenanceAttachment.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenanceRecord.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });

  it('appends PDF attachments to the journal export', async () => {
    const record = await prisma.maintenanceRecord.create({
      data: {
        organizationId: orgId,
        vehicleId,
        name: 'Receipt work',
        performedAt: new Date('2026-09-06T10:00:00Z'),
        createdById: adminId,
      },
    });
    const boundary = '----testboundary99';
    const donor = await PDFDocument.create();
    donor.addPage([400, 300]);
    const pdf = Buffer.from(await donor.save());
    const payload = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="r.pdf"\r\nContent-Type: application/pdf\r\n\r\n`
      ),
      pdf,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const uploaded = await app.inject({
      method: 'POST',
      url: `/v1/maintenance/records/${record.id}/attachments`,
      headers: { ...adminHeaders(), 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    expect(uploaded.statusCode).toBe(201);
    const stored = await prisma.maintenanceAttachment.findMany({ where: { recordId: record.id } });
    expect(stored).toHaveLength(1);
    expect(stored[0].mimeType).toBe('application/pdf');

    const pages = async (query: string) => {
      const response = await app.inject({
        method: 'GET',
        url: `/v1/maintenance/records/export?format=pdf${query}`,
        headers: adminHeaders(),
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('application/pdf');
      return (await PDFDocument.load(response.rawPayload)).getPageCount();
    };
    // The journal's own pages, then the receipt's one page after them; an
    // explicit `false` is the plain journal.
    const journalPages = await pages('');
    expect(await pages('&attachments=true')).toBe(journalPages + 1);
    expect(await pages('&attachments=false')).toBe(journalPages);

    const asUser = await app.inject({
      method: 'GET',
      url: '/v1/maintenance/records/export?format=pdf&attachments=true',
      headers: { ...adminHeaders(), 'x-test-role': 'USER' },
    });
    expect(asUser.statusCode).toBe(403);

    await prisma.maintenanceRecord.delete({ where: { id: record.id } });
  });
});
