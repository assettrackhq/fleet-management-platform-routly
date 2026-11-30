import { expect, it } from 'vitest';
import { describeIntegration, useDrivingOrg } from './driving.fixtures.js';

const T = (iso: string) => new Date(iso);

describeIntegration('Driving Score analytics', () => {
  const ctx = useDrivingOrg('summary');
  const { adminHeaders, userHeaders, get } = ctx;
  const period = 'from=2026-03-01&to=2026-03-02';

  it('summarises drivers with the hand-computed scores', async () => {
    const { status, body } = await get(
      `/v1/analytics/driving/summary?${period}&by=driver`,
      adminHeaders()
    );
    expect(status).toBe(200);
    expect(body.rows.map((r: { name: string }) => r.name)).toEqual(['Anna', 'Boris']);
    expect(body.rows[0]).toMatchObject({
      score: 40,
      level: 'poor',
      violations: 3,
      distanceKm: 100,
    });
    expect(body.rows[1]).toMatchObject({ score: 100, level: 'excellent', violations: 0 });
    expect(body.fleet).toMatchObject({ trips: 2, distanceKm: 150, violations: 3 });
    expect(body.fleet.avgScore).toBe(70);
    // Midpoint is noon UTC: everything sits in the first half.
    expect(body.trend).toMatchObject({ second: null, changePct: null });
    expect(body.trend.first).toBe(60);
    expect(body.filters.metric).toBe('distance');
  });

  it('aggregates one fleet row for by=fleet', async () => {
    const { status, body } = await get(
      `/v1/analytics/driving/summary?${period}&by=fleet`,
      adminHeaders()
    );
    expect(status).toBe(200);
    expect(body.rows).toHaveLength(1);
    // D=150, cost=60.3 → round(100×89.7/150) = round(59.8) = 60.
    expect(body.rows[0]).toMatchObject({ id: 'fleet', trips: 2, violations: 3, score: 60 });
  });

  it('buckets the day with scaled lost points', async () => {
    const { status, body } = await get(`/v1/analytics/driving/daily?${period}`, adminHeaders());
    expect(status).toBe(200);
    expect(body.days.map((d: { date: string }) => d.date)).toEqual(['2026-03-01', '2026-03-02']);
    expect(body.days[0]).toMatchObject({ distanceKm: 150, score: 60 });
    expect(body.days[0].lost.speeding).toBeCloseTo(40, 10);
    expect(body.days[1]).toMatchObject({ distanceKm: 0, score: null });
  });

  it('restricts a granted user to their vehicle', async () => {
    await ctx.prisma.userVehicleGrant.create({
      data: { userId: ctx.userId, vehicleId: ctx.v1, organizationId: ctx.orgId },
    });
    try {
      const { status, body } = await get(
        `/v1/analytics/driving/summary?${period}&by=vehicle`,
        userHeaders()
      );
      expect(status).toBe(200);
      expect(body.rows.map((r: { id: string }) => r.id)).toEqual([ctx.v1]);
    } finally {
      await ctx.prisma.userVehicleGrant.deleteMany({ where: { organizationId: ctx.orgId } });
    }
  });

  it('yields nothing for a foreign vehicle id, not somebody else’s rows', async () => {
    const { status, body } = await get(
      `/v1/analytics/driving/summary?${period}&by=vehicle&vehicleIds=00000000-0000-7000-8000-000000000000`,
      adminHeaders()
    );
    expect(status).toBe(200);
    expect(body.rows).toEqual([]);
    expect(body.fleet.violations).toBe(0);
  });

  it('returns empty envelopes for a data-less period', async () => {
    const { status, body } = await get(
      '/v1/analytics/driving/summary?from=2025-01-01&to=2025-01-02&by=driver',
      adminHeaders()
    );
    expect(status).toBe(200);
    expect(body.rows).toEqual([]);
    expect(body.fleet).toMatchObject({ avgScore: null, violations: 0 });
    expect(body.trend).toEqual({ first: null, second: null, changePct: null });
  });

  it('takes driverIds=unassigned as the rows with no driver', async () => {
    const day = 'from=2026-03-05&to=2026-03-05';
    await ctx.prisma.activity.createMany({
      data: [
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.v2,
          driverId: null,
          type: 'trip',
          begin: T('2026-03-05T10:00:00Z'),
          end: T('2026-03-05T11:00:00Z'),
          metrics: { distance: 40, duration: 3600 },
        },
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.v2,
          driverId: null,
          type: 'speeding',
          severity: 'HIGH',
          begin: T('2026-03-05T10:10:00Z'),
          end: T('2026-03-05T10:15:00Z'),
          metrics: { distance: 2, duration: 300, tier: 1, weight: 3, value: 25 },
        },
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.v2,
          driverId: ctx.borisId,
          type: 'trip',
          begin: T('2026-03-05T12:00:00Z'),
          end: T('2026-03-05T13:00:00Z'),
          metrics: { distance: 60, duration: 3600 },
        },
      ],
    });

    const unassigned = await get(
      `/v1/analytics/driving/summary?${day}&by=driver&driverIds=unassigned`,
      adminHeaders()
    );
    expect(unassigned.status).toBe(200);
    expect(unassigned.body.rows).toHaveLength(1);
    // D=40, cost=3×2=6 → 85.
    expect(unassigned.body.rows[0]).toMatchObject({
      id: 'unassigned',
      name: null,
      distanceKm: 40,
      violations: 1,
      score: 85,
    });

    const feed = await get(
      `/v1/analytics/driving/violations?${day}&driverIds=unassigned`,
      adminHeaders()
    );
    expect(feed.body.rows).toHaveLength(1);
    expect(feed.body.rows[0].driver).toBeNull();

    // OR-ed with real ids, not instead of them.
    const both = await get(
      `/v1/analytics/driving/summary?${day}&by=driver&driverIds=${ctx.borisId},unassigned`,
      adminHeaders()
    );
    expect(both.body.rows.map((r: { id: string }) => r.id).sort()).toEqual(
      [ctx.borisId, 'unassigned'].sort()
    );
  });

  it('ignores criteria that are not scoring criteria', async () => {
    const { status, body } = await get(
      `/v1/analytics/driving/summary?${period}&by=driver&criteria=speeding,trip,no-such`,
      adminHeaders()
    );
    expect(status).toBe(200);
    expect(body.filters.criteria).toEqual(['speeding']);
    // Only the speeding violation, and no trip counted as one.
    expect(body.fleet.violations).toBe(1);
  });

  it('falls back to UTC for a stored time zone the runtime does not know', async () => {
    await ctx.prisma.userPreferences.upsert({
      where: { userId: ctx.adminId },
      update: { timezone: 'Not/AZone' },
      create: { organizationId: ctx.orgId, userId: ctx.adminId, timezone: 'Not/AZone' },
    });
    try {
      const { status, body } = await get(`/v1/analytics/driving/daily?${period}`, adminHeaders());
      expect(status).toBe(200);
      expect(body.days[0]).toMatchObject({ date: '2026-03-01', score: 60 });
    } finally {
      await ctx.prisma.userPreferences.deleteMany({ where: { userId: ctx.adminId } });
    }
  });
});
