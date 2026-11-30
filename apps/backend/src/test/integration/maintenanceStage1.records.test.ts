import { expect, it } from 'vitest';
import { describeIntegration, useMaintenanceStage1Fixture } from './maintenanceStage1.fixtures.js';

function pdfBuffer(sizeBytes: number): Buffer {
  const buffer = Buffer.alloc(sizeBytes, 0);
  buffer.write('%PDF-1.4', 0);
  return buffer;
}

function multipart(
  fileName: string,
  buffer: Buffer,
  mimeType: string
): { payload: Buffer; headers: Record<string, string> } {
  const boundary = '----testboundary1234';
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    payload: Buffer.concat([head, buffer, tail]),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

/**
 * Stage 1 acceptance: uploads are bounded, and a driver with a grant can
 * log work but cannot rewrite someone else's.
 */
describeIntegration('Maintenance stage 1', () => {
  const ctx = useMaintenanceStage1Fixture('records');
  const { adminHeaders, userHeaders } = ctx;

  it('rejects an 11 MB upload with 413', async () => {
    const record = await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        name: 'Big invoice',
        performedAt: new Date('2026-09-05T10:00:00Z'),
        createdById: ctx.adminId,
      },
    });
    const { payload, headers } = multipart(
      'invoice.pdf',
      pdfBuffer(11 * 1024 * 1024),
      'application/pdf'
    );
    const response = await ctx.app.inject({
      method: 'POST',
      url: `/v1/maintenance/records/${record.id}/attachments`,
      headers: { ...adminHeaders(), ...headers },
      payload,
    });
    expect(response.statusCode).toBe(413);
    await ctx.prisma.maintenanceRecord.delete({ where: { id: record.id } });
  });

  it('answers 404 for a foreign organisation on attachments', async () => {
    const record = await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        name: 'Receipt',
        performedAt: new Date('2026-09-06T10:00:00Z'),
        createdById: ctx.adminId,
      },
    });
    const foreign = {
      'x-test-org-id': ctx.otherOrgId,
      'x-test-user-id': ctx.adminId,
      'x-test-role': 'ADMIN',
    };
    const response = await ctx.app.inject({
      method: 'GET',
      url: `/v1/maintenance/records/${record.id}/attachments/e748199f-0926-53ea-ac98-2ee6b9efbd92`,
      headers: foreign,
    });
    expect(response.statusCode).toBe(404);
    await ctx.prisma.maintenanceRecord.delete({ where: { id: record.id } });
  });

  it('summarises counters, attention and recent rows in one call', async () => {
    const record = await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        name: 'Summary probe',
        performedAt: new Date('2026-09-11T10:00:00Z'),
        createdById: ctx.adminId,
      },
    });
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/v1/maintenance/summary',
      headers: adminHeaders(),
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.counters.total).toBeGreaterThanOrEqual(1);
    expect(body.counters.ok + body.counters.dueSoon + body.counters.overdue).toBe(
      body.counters.total
    );
    expect(body.recent.length).toBeGreaterThanOrEqual(1);
    expect(body.recent[0].items).toBeDefined();
    await ctx.prisma.maintenanceRecord.delete({ where: { id: record.id } });
  });

  it('lets a granted USER log work but not rewrite someone elses row', async () => {
    const created = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/records',
      headers: userHeaders(),
      payload: {
        vehicleId: ctx.v1,
        name: 'Washer fluid',
        performedAt: '2026-09-07T10:00:00Z',
        items: [{ kind: 'PART', description: 'Washer fluid 5L', quantity: 1, unitPrice: 12.5 }],
      },
    });
    expect(created.statusCode).toBe(201);
    const mine = JSON.parse(created.body);
    expect(mine.cost).toBe('12.50');
    expect(mine.items).toHaveLength(1);

    const theirs = await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        name: 'Admin work',
        performedAt: new Date('2026-09-08T10:00:00Z'),
        createdById: ctx.adminId,
      },
    });
    const patched = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/records/${theirs.id}`,
      headers: userHeaders(),
      payload: { notes: 'rewritten' },
    });
    expect(patched.statusCode).toBe(403);

    const ungranted = await ctx.prisma.vehicle.create({
      data: { name: 'Truck 9', plateNumber: 'M1-9', organizationId: ctx.orgId },
    });
    const denied = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/records',
      headers: userHeaders(),
      payload: { vehicleId: ungranted.id, name: 'Sneaky', performedAt: '2026-09-09T10:00:00Z' },
    });
    expect(denied.statusCode).toBe(404);

    await ctx.prisma.maintenanceRecord.deleteMany({ where: { id: { in: [mine.id, theirs.id] } } });
    await ctx.prisma.vehicle.delete({ where: { id: ungranted.id } });
  });
});
