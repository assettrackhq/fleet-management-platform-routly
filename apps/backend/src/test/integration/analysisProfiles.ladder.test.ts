import { expect, it } from 'vitest';
import { describeIntegration, useProfilesOrg } from './analysisProfiles.fixtures.js';

describeIntegration('Analysis Profiles API Integration', () => {
  const ctx = useProfilesOrg('ladder');
  const { put, resolved } = ctx;

  it('reports the shipped defaults when nothing is configured', async () => {
    const body = await resolved(ctx.vanId);
    expect(body.isDefault).toBe(true);
    expect(body.config.speedThreshold).toBe(3);
    expect(body.config.idleTimeoutMs).toBe(600000);
  });

  it('applies an organisation override to every vehicle', async () => {
    const res = await put({
      kind: 'trip',
      scope: 'ORGANIZATION',
      config: { speedThreshold: 6 },
    });
    expect(res.statusCode).toBe(200);

    for (const id of [ctx.vanId, ctx.reeferId]) {
      const body = await resolved(id);
      expect(body.config.speedThreshold).toBe(6);
      expect(body.isDefault).toBe(false);
      // Untouched keys still come from the defaults.
      expect(body.config.idleTimeoutMs).toBe(600000);
    }
  });

  it('lets a nested group beat its parent for only its own vehicles', async () => {
    await put({ kind: 'trip', scope: 'ORGANIZATION', config: { idleTimeoutMs: 600000 } });
    await put({
      kind: 'trip',
      scope: 'GROUP',
      groupId: ctx.vansGroupId,
      config: { idleTimeoutMs: 900000 },
    });
    await put({
      kind: 'trip',
      scope: 'GROUP',
      groupId: ctx.reefersGroupId,
      config: { idleTimeoutMs: 3600000 },
    });

    // The reefer sits in both groups; the nearer one wins.
    expect((await resolved(ctx.reeferId)).config.idleTimeoutMs).toBe(3600000);
    expect((await resolved(ctx.vanId)).config.idleTimeoutMs).toBe(900000);
  });

  it('lets a vehicle override beat the groups above it', async () => {
    await put({
      kind: 'trip',
      scope: 'GROUP',
      groupId: ctx.reefersGroupId,
      config: { speedThreshold: 8 },
    });
    await put({
      kind: 'trip',
      scope: 'VEHICLE',
      vehicleId: ctx.reeferId,
      config: { speedThreshold: 12 },
    });

    expect((await resolved(ctx.reeferId)).config.speedThreshold).toBe(12);
  });

  it('replaces rather than duplicates, and bumps the version', async () => {
    await put({ kind: 'trip', scope: 'ORGANIZATION', config: { speedThreshold: 4 } });
    const second = await put({
      kind: 'trip',
      scope: 'ORGANIZATION',
      config: { speedThreshold: 7 },
    });

    expect(second.json().version).toBe(2);
    const rows = await ctx.prisma.analysisProfile.findMany({
      where: { organizationId: ctx.orgId },
    });
    expect(rows).toHaveLength(1);
    expect((await resolved(ctx.vanId)).config.speedThreshold).toBe(7);
  });

  it('lists every alert with the settings the fleet has in force', async () => {
    const before = await ctx.app
      .inject({ method: 'GET' as const, url: '/v1/alert-settings', headers: ctx.headers() })
      .then((r) => r.json());

    expect(Array.isArray(before.alerts)).toBe(true);
    if (before.alerts.length === 0) return; // no seeded event types in this database

    const target = before.alerts[0];
    expect(target.isCustomised).toBe(false);

    const res = await put({
      kind: 'alerts',
      scope: 'ORGANIZATION',
      config: { [target.slug]: { isEnabled: false } },
    });
    expect(res.statusCode).toBe(200);

    const after = await ctx.app
      .inject({ method: 'GET' as const, url: '/v1/alert-settings', headers: ctx.headers() })
      .then((r) => r.json());
    const updated = after.alerts.find((a: { slug: string }) => a.slug === target.slug);

    expect(updated.isCustomised).toBe(true);
    expect(updated.effective.isEnabled).toBe(false);
    // The defaults still report what a reset would restore.
    expect(updated.defaults.isEnabled).toBe(true);
  });

  it('refuses a vehicle from another organisation', async () => {
    const other = await ctx.prisma.organization.create({
      data: { name: 'Other', slug: 'test-profiles-other' },
    });
    const stranger = await ctx.prisma.vehicle.create({
      data: { name: 'Stranger', plateNumber: 'OTH-001', organizationId: other.id },
    });

    const res = await put({
      kind: 'trip',
      scope: 'VEHICLE',
      vehicleId: stranger.id,
      config: { speedThreshold: 9 },
    });
    expect(res.statusCode).toBe(404);

    await ctx.prisma.vehicle.deleteMany({ where: { organizationId: other.id } });
    await ctx.prisma.organization.delete({ where: { id: other.id } });
  });
});
