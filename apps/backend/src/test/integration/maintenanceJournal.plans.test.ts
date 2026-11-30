import { expect, it } from 'vitest';
import { describeIntegration, useJournalOrgs } from './maintenanceJournal.fixtures.js';

/**
 * The journal's review fixes: who may move a plan through it, which plan it
 * may name, how the origin is derived from it, and what leaves with a row.
 */
describeIntegration('Maintenance journal', () => {
  const ctx = useJournalOrgs('plans');
  const { admin, user, as, plan } = ctx;

  it('answers 404 for a plan of another vehicle or another organisation', async () => {
    const otherVehiclePlan = await plan(ctx.v2);
    const foreignPlan = await ctx.prisma.maintenancePlan.create({
      data: {
        organizationId: ctx.otherOrgId,
        vehicleId: ctx.foreignVehicle,
        name: 'X',
        intervalDays: 30,
      },
    });
    for (const planId of [otherVehiclePlan.id, foreignPlan.id]) {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/maintenance/records',
        headers: admin(),
        payload: {
          vehicleId: ctx.v1,
          name: 'Service',
          planId,
          performedAt: '2026-09-01T10:00:00Z',
        },
      });
      expect(response.statusCode).toBe(404);
    }
    const untouched = await ctx.prisma.maintenancePlan.findUnique({
      where: { id: foreignPlan.id },
    });
    expect(untouched?.lastServiceAt).toBeNull();
  });

  it('reads one record, and 404s it for another organisation', async () => {
    const created = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/records',
      headers: admin(),
      payload: { vehicleId: ctx.v1, name: 'Brake pads', performedAt: '2026-09-03T10:00:00Z' },
    });
    expect(created.statusCode).toBe(201);
    const id = JSON.parse(created.body).id;

    const own = await ctx.app.inject({
      method: 'GET',
      url: `/v1/maintenance/records/${id}`,
      headers: admin(),
    });
    expect(own.statusCode).toBe(200);
    expect(JSON.parse(own.body)).toMatchObject({ id, name: 'Brake pads', vehicleId: ctx.v1 });

    const foreign = await ctx.app.inject({
      method: 'GET',
      url: `/v1/maintenance/records/${id}`,
      headers: as('ADMIN', () => ctx.otherOrgId)(),
    });
    expect(foreign.statusCode).toBe(404);
  });

  it('keeps a USER from moving a plan through the journal', async () => {
    const target = await plan(ctx.v1);
    const linked = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/records',
      headers: user(),
      payload: { vehicleId: ctx.v1, name: 'Oil', planId: target.id, performedAt: '2026-09-02' },
    });
    expect(linked.statusCode).toBe(403);

    const own = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/records',
      headers: user(),
      payload: { vehicleId: ctx.v1, name: 'Wipers', performedAt: '2026-09-02T10:00:00Z' },
    });
    expect(own.statusCode).toBe(201);
    const id = JSON.parse(own.body).id;
    const relink = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/records/${id}`,
      headers: user(),
      payload: { planId: target.id },
    });
    expect(relink.statusCode).toBe(403);
    const notes = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/records/${id}`,
      headers: user(),
      payload: { notes: 'Both blades' },
    });
    expect(notes.statusCode).toBe(200);

    // A manager links it; the USER may still not move or delete it.
    await ctx.prisma.maintenanceRecord.update({ where: { id }, data: { planId: target.id } });
    const redate = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/records/${id}`,
      headers: user(),
      payload: { performedAt: '2026-09-03T10:00:00Z' },
    });
    expect(redate.statusCode).toBe(403);
    const remove = await ctx.app.inject({
      method: 'DELETE',
      url: `/v1/maintenance/records/${id}`,
      headers: user(),
    });
    expect(remove.statusCode).toBe(403);
  });

  it('takes the latest reading per axis and clears the reminder when the origin moves', async () => {
    const target = await plan(ctx.v2, {
      lastNotifiedStatus: 'OVERDUE',
      lastNotifiedAt: new Date(),
    });
    const log = (performedAt: string, odometerKm?: number) =>
      ctx.app.inject({
        method: 'POST',
        url: '/v1/maintenance/records',
        headers: admin(),
        payload: { vehicleId: ctx.v2, name: 'Service', planId: target.id, performedAt, odometerKm },
      });
    expect((await log('2026-08-01T10:00:00Z', 120_000)).statusCode).toBe(201);
    // Later, but without a reading: the calendar moves, the distance does not.
    expect((await log('2026-09-01T10:00:00Z')).statusCode).toBe(201);

    const moved = await ctx.prisma.maintenancePlan.findUniqueOrThrow({ where: { id: target.id } });
    expect(moved.lastServiceAt?.toISOString()).toBe('2026-09-01T10:00:00.000Z');
    expect(moved.lastServiceMeters).toBe(120_000_000);
    expect(moved.lastNotifiedStatus).toBeNull();

    // A completion back-dated behind both is history, not a step back.
    const back = await ctx.app.inject({
      method: 'POST',
      url: `/v1/maintenance/plans/${target.id}/complete`,
      headers: admin(),
      payload: { performedAt: '2026-07-01T10:00:00Z', odometerKm: 110_000 },
    });
    expect(back.statusCode).toBe(201);
    const after = await ctx.prisma.maintenancePlan.findUniqueOrThrow({ where: { id: target.id } });
    expect(after.lastServiceAt?.toISOString()).toBe('2026-09-01T10:00:00.000Z');
    expect(after.lastServiceMeters).toBe(120_000_000);

    const plain = await ctx.app.inject({
      method: 'POST',
      url: '/v1/maintenance/records',
      headers: admin(),
      payload: { vehicleId: ctx.v2, name: 'Wash', performedAt: '2026-09-04T10:00:00Z' },
    });
    // The completion's currency is the organisation's, like a record's.
    expect(JSON.parse(back.body).currency).toBe(JSON.parse(plain.body).currency);
  });

  it('lets the journal decide the origin of an axis a PATCH switches on', async () => {
    const target = await plan(ctx.v2, { intervalDays: null });
    await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v2,
        planId: target.id,
        name: 'Service',
        performedAt: new Date('2026-06-01T10:00:00Z'),
        odometerMeters: 100_000_000,
      },
    });
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/plans/${target.id}`,
      headers: admin(),
      payload: { intervalDays: 180 },
    });
    expect(response.statusCode).toBe(200);
    const patched = await ctx.prisma.maintenancePlan.findUniqueOrThrow({
      where: { id: target.id },
    });
    expect(patched.lastServiceAt?.toISOString()).toBe('2026-06-01T10:00:00.000Z');
    expect(patched.originAt).not.toBeNull();
  });
});
