import { expect, it } from 'vitest';
import { describeIntegration, useDrivingReportsFixture } from './drivingReports.fixtures.js';

/**
 * DRIVING_SCORE and VIOLATIONS reports converge with the analytics screen by
 * construction: the generators reuse its builders. These tests pin the wire
 * shapes and the file downloads; the arithmetic itself is covered where the
 * builders are tested.
 */
describeIntegration('Driving reports', () => {
  const ctx = useDrivingReportsFixture('figures');
  const { adminHeaders } = ctx;

  const period = { from: '2026-03-01T00:00:00.000Z', to: '2026-03-02T00:00:00.000Z' };

  const generate = (payload: Record<string, unknown>) =>
    ctx.app
      .inject({
        method: 'POST',
        url: '/v1/reports/generate',
        headers: adminHeaders(),
        payload: { eventTypes: [], columns: [], ...period, ...payload },
      })
      .then((r) => ({ status: r.statusCode, body: JSON.parse(r.body) }));

  it('fills DATE rows with the day’s real figures and scores the totals row', async () => {
    const { status, body } = await generate({ reportType: 'DRIVING_SCORE', rowGroupBy: 'DATE' });
    expect(status).toBe(200);
    expect(body.rows).toHaveLength(1);
    // The day's one trip and one violation: D=100, cost=3×20=60 → 40, poor.
    expect(body.rows[0]).toMatchObject({
      date: '2026-03-01',
      trips: 1,
      distanceKm: 100,
      durationSec: 3600,
      violations: 1,
      cost: 60,
      score: 40,
      level: 'poor',
      rate: 1,
    });
    expect(body.totals).toMatchObject({ trips: 1, violations: 1, score: 40 });
  });

  it('counts DATE rows in the requester’s time zone, as the screen does', async () => {
    // UTC+14: the 10:00Z trip is already 2 March there.
    await ctx.prisma.userPreferences.create({
      data: { organizationId: ctx.orgId, userId: ctx.adminId, timezone: 'Pacific/Kiritimati' },
    });
    try {
      const { body } = await generate({ reportType: 'DRIVING_SCORE', rowGroupBy: 'DATE' });
      expect(body.rows.map((r: { date: string }) => r.date)).toEqual(['2026-03-01', '2026-03-02']);
      expect(body.rows[0]).toMatchObject({ trips: 0, violations: 0, score: null });
      expect(body.rows[1]).toMatchObject({ trips: 1, violations: 1, score: 40 });
    } finally {
      await ctx.prisma.userPreferences.deleteMany({ where: { userId: ctx.adminId } });
    }
  });

  it('scores a vehicle group from its summed distance and cost', async () => {
    const { body } = await generate({ reportType: 'DRIVING_SCORE', rowGroupBy: 'VEHICLE_GROUP' });
    expect(body.rows).toHaveLength(1);
    expect(body.rows[0]).toMatchObject({ name: 'Ungrouped', score: 40, level: 'poor' });
  });

  it('filters drivers by who drove, not by who drives now, and keeps retired vehicles', async () => {
    // Nobody is assigned to the vehicle today, and it has been retired.
    await ctx.prisma.vehicle.update({
      where: { id: ctx.vehicleId },
      data: { archivedAt: new Date() },
    });
    try {
      const { body } = await generate({
        reportType: 'DRIVING_SCORE',
        rowGroupBy: 'DRIVER',
        driverIds: [ctx.driverId],
      });
      expect(body.rows).toHaveLength(1);
      expect(body.rows[0]).toMatchObject({ name: 'Anna', violations: 1 });
    } finally {
      await ctx.prisma.vehicle.update({ where: { id: ctx.vehicleId }, data: { archivedAt: null } });
    }
  });

  it('applies the violations tab’s severity and minimum value to VIOLATIONS', async () => {
    const run = (filters: Record<string, unknown>) =>
      generate({ reportType: 'VIOLATIONS', rowGroupBy: 'DRIVER', ...filters });
    // The one violation: HIGH, value 25.
    expect((await run({ severities: ['HIGH'], minValue: 10 })).body.totalCount).toBe(1);
    expect((await run({ severities: ['LOW'] })).body.totalCount).toBe(0);
    expect((await run({ minValue: 30 })).body.totalCount).toBe(0);
  });

  it('carries the per-criterion cells on each row', async () => {
    const { body } = await generate({ reportType: 'DRIVING_SCORE', rowGroupBy: 'DRIVER' });
    expect(body.rows[0].criteria).toEqual({ speeding: { count: 1, amount: 20, cost: 60 } });
  });

  it('trims VIOLATIONS to drivingScore.since, like the feed', async () => {
    await ctx.prisma.analysisProfile.create({
      data: {
        kind: 'SCORING',
        scope: 'ORGANIZATION',
        organizationId: ctx.orgId,
        config: { drivingScore: { since: '2026-03-01T11:00:00.000Z' } },
      },
    });
    try {
      const { body } = await generate({ reportType: 'VIOLATIONS', rowGroupBy: 'DRIVER' });
      expect(body.totalCount).toBe(0);
    } finally {
      await ctx.prisma.analysisProfile.deleteMany({ where: { organizationId: ctx.orgId } });
    }
  });
});
