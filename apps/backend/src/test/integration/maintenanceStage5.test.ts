/**
 * Stage 5 acceptance: costs add up with a parts/labour split, and templates
 * apply and propagate without clobbering hand-tuned plans. The document
 * watch, the MAINTENANCE report and the receipts in the PDF export have files
 * of their own.
 */
import { describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import { adminHeaders, maintenanceStage5Fixture, stage5 } from './maintenanceStage5.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Maintenance stage 5', () => {
  maintenanceStage5Fixture();

  it('adds up costs with a parts/labour split and per-1000 km', async () => {
    const { app, prisma, orgId, adminId, v1 } = stage5;
    await tripRows(prisma).create({
      data: {
        organizationId: orgId,
        vehicleId: v1,
        startTime: new Date('2026-09-01T10:00:00Z'),
        endTime: new Date('2026-09-01T12:00:00Z'),
        distance: 500,
        duration: 7200,
        maxSpeed: 90,
        avgSpeed: 60,
        tripType: 'BUSINESS',
      },
    });
    const record = await prisma.maintenanceRecord.create({
      data: {
        organizationId: orgId,
        vehicleId: v1,
        name: 'Service',
        performedAt: new Date('2026-09-05T10:00:00Z'),
        cost: '132.40',
        currency: 'EUR',
        createdById: adminId,
        items: {
          create: [
            {
              organizationId: orgId,
              kind: 'PART',
              description: 'Filter',
              quantity: 2,
              unitPrice: 21.2,
              position: 0,
            },
            {
              organizationId: orgId,
              kind: 'LABOUR',
              description: 'Work',
              quantity: 1,
              unitPrice: 90,
              position: 1,
            },
          ],
        },
      },
    });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/maintenance/costs?from=2026-09-01T00:00:00.000Z&to=2026-09-30T00:00:00.000Z',
      headers: adminHeaders(),
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    const row = body.rows.find((r: { vehicleId: string }) => r.vehicleId === v1);
    // 2 × 21.20 parts + 90 labour = 132.40; 500 km driven.
    expect(row).toMatchObject({ records: 1, currency: 'EUR' });
    expect(row.costTotal).toBeCloseTo(132.4, 2);
    expect(row.costParts).toBeCloseTo(42.4, 2);
    expect(row.costLabour).toBeCloseTo(90, 2);
    expect(row.per1000km).toBeCloseTo(264.8, 1);

    await prisma.maintenanceRecord.delete({ where: { id: record.id } });
  });

  it('applies a template and propagates without clobbering hand-tuned plans', async () => {
    const { app, prisma, v1, v2 } = stage5;
    const created = await app.inject({
      method: 'POST',
      url: '/v1/maintenance/templates',
      headers: adminHeaders(),
      payload: { name: 'Oil', intervalKm: 10_000 },
    });
    expect(created.statusCode).toBe(201);
    const template = JSON.parse(created.body);

    const applied = await app.inject({
      method: 'POST',
      url: `/v1/maintenance/templates/${template.id}/apply`,
      headers: adminHeaders(),
      payload: { vehicleIds: [v1, v2] },
    });
    expect(applied.statusCode).toBe(201);
    expect(JSON.parse(applied.body).created).toHaveLength(2);

    // Hand-tune one plan's interval, then propagate a rename + new interval.
    const tuned = await prisma.maintenancePlan.findFirst({
      where: { sourceTemplateId: template.id, vehicleId: v2 },
    });
    await prisma.maintenancePlan.update({
      where: { id: tuned!.id },
      data: { intervalMeters: 99_000_000 },
    });
    const patched = await app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/templates/${template.id}`,
      headers: adminHeaders(),
      payload: { name: 'Oil change', intervalKm: 15_000, propagate: true },
    });
    expect(patched.statusCode).toBe(200);

    const follower = await prisma.maintenancePlan.findFirst({
      where: { sourceTemplateId: template.id, vehicleId: v1 },
    });
    const kept = await prisma.maintenancePlan.findFirst({
      where: { sourceTemplateId: template.id, vehicleId: v2 },
    });
    expect(follower?.name).toBe('Oil change');
    expect(follower?.intervalMeters).toBe(15_000_000);
    expect(kept?.name).toBe('Oil change');
    expect(kept?.intervalMeters).toBe(99_000_000);

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/v1/maintenance/templates/${template.id}`,
      headers: adminHeaders(),
    });
    expect(deleted.statusCode).toBe(204);
    expect(await prisma.maintenancePlan.count({ where: { sourceTemplateId: template.id } })).toBe(
      0
    );
  });
});
