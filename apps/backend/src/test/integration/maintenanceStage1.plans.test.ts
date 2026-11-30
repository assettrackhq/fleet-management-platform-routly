import { expect, it } from 'vitest';
import { describeIntegration, useMaintenanceStage1Fixture } from './maintenanceStage1.fixtures.js';

/**
 * Stage 1 acceptance: the journal owns the plan origin and bulk creation
 * reports per vehicle.
 */
describeIntegration('Maintenance stage 1', () => {
  const ctx = useMaintenanceStage1Fixture('plans');
  const { adminHeaders } = ctx;

  it('deleting the last record rolls the plan origin back to its creation snapshot', async () => {
    const second = await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        planId: ctx.planId,
        name: 'Oil change',
        performedAt: new Date('2026-09-10T10:00:00Z'),
        odometerMeters: 95_000_000,
        createdById: ctx.adminId,
      },
    });
    // The second record moved the origin forward first.
    await ctx.app.inject({
      method: 'DELETE',
      url: `/v1/maintenance/records/${second.id}`,
      headers: adminHeaders(),
    });
    const plan = await ctx.prisma.maintenancePlan.findUnique({ where: { id: ctx.planId } });
    expect(plan?.lastServiceMeters).toBe(90_000_000);

    await ctx.app.inject({
      method: 'DELETE',
      url: `/v1/maintenance/records/${ctx.recordId}`,
      headers: adminHeaders(),
    });
    // Back to where the plan was made, not to nothing: a null origin would
    // hand the axis to the next reading and quietly move the interval forward.
    const rolled = await ctx.prisma.maintenancePlan.findUnique({ where: { id: ctx.planId } });
    expect(rolled?.lastServiceMeters).toBe(85_000_000);
    expect(rolled?.lastServiceAt).toBeNull();
  });

  it('refuses origin edits while records exist', async () => {
    const record = await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        planId: ctx.planId,
        name: 'Oil change',
        performedAt: new Date('2026-09-01T10:00:00Z'),
        odometerMeters: 90_000_000,
        createdById: ctx.adminId,
      },
    });
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/plans/${ctx.planId}`,
      headers: adminHeaders(),
      payload: { lastServiceKm: 80_000 },
    });
    expect(response.statusCode).toBe(409);
    await ctx.prisma.maintenanceRecord.delete({ where: { id: record.id } });
  });

  it('creates two plans and fails the trailer on bulk', async () => {
    const v2 = await ctx.prisma.vehicle.create({
      data: { name: 'Truck 2', plateNumber: 'M1-2', organizationId: ctx.orgId },
    });
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/plans/bulk',
      headers: adminHeaders(),
      payload: {
        vehicleIds: [ctx.v1, v2.id, ctx.trailerId],
        name: 'Inspection',
        intervalHours: 250,
      },
    });
    expect(response.statusCode).toBe(201);
    const body = JSON.parse(response.body);
    expect(body.created).toHaveLength(2);
    expect(body.failed).toHaveLength(1);
    expect(body.failed[0].vehicleId).toBe(ctx.trailerId);
  });
});
