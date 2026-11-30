import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describeIntegration, useRbacOrg } from './rbac.fixtures.js';

describeIntegration('RBAC Integration', () => {
  const ctx = useRbacOrg('narrowing');
  const { adminHeaders, userHeaders } = ctx;

  describe('named narrowings only ever reduce the grant', () => {
    it('a group holding only vehicles the USER is not granted is an empty intersection', async () => {
      const group = await ctx.prisma.group.create({
        data: { name: 'RBAC Other Group', organizationId: ctx.orgId },
      });
      await ctx.prisma.vehicle.update({ where: { id: ctx.vehicleB }, data: { groupId: group.id } });
      await ctx.prisma.userVehicleGrant.create({
        data: { userId: ctx.restrictedUserId, vehicleId: ctx.vehicleA, organizationId: ctx.orgId },
      });
      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/vehicles?limit=50&groupId=${group.id}`,
        headers: userHeaders(),
      });
      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body).data).toEqual([]);
    });

    it("another organisation's vehicle id yields nothing, even for an ADMIN", async () => {
      const foreignOrg = await ctx.prisma.organization.create({
        data: { name: 'RBAC Foreign Org', slug: `rbac-foreign-${Date.now()}` },
      });
      try {
        const foreign = await ctx.prisma.vehicle.create({
          data: { name: 'Foreign', plateNumber: 'RBAC-F', organizationId: foreignOrg.id },
        });
        for (const url of [
          `/v1/trips?vehicleId=${foreign.id}`,
          `/v1/trips?vehicleIds=${foreign.id}`,
        ]) {
          const response = await ctx.app.inject({ method: 'GET', url, headers: adminHeaders() });
          expect(response.statusCode, url).toBe(200);
          const body = JSON.parse(response.body);
          expect(body.data ?? body.totals ?? [], url).not.toContainEqual(
            expect.objectContaining({ vehicleId: foreign.id })
          );
          expect(body.pagination?.total ?? 0, url).toBe(0);
        }
      } finally {
        await ctx.prisma.vehicle.deleteMany({ where: { organizationId: foreignOrg.id } });
        await ctx.prisma.organization.delete({ where: { id: foreignOrg.id } });
      }
    });
  });

  /**
   * SECURITY (BUG #2 regression): a grant-restricted USER whose only grant is an
   * EMPTY group (resolves to ZERO accessible vehicles) must get an EMPTY report,
   * NOT the whole org. Before the fix, an empty restriction array skipped the
   * vehicle filter and aggregated all org data.
   */
  describe('empty-grant USER gets an empty report (not whole-org)', () => {
    const REPORT_RANGE = { from: '2024-01-01T00:00:00.000Z', to: '2024-01-31T00:00:00.000Z' };

    beforeEach(async () => {
      // Seed org-wide event data so an unfiltered query WOULD return rows.
      await ctx.prisma.event.createMany({
        data: [ctx.vehicleA, ctx.vehicleB, ctx.vehicleC].map((vehicleId) => ({
          organizationId: ctx.orgId,
          vehicleId,
          type: 'TRIP_END',
          timestamp: new Date('2024-01-10T12:00:00.000Z'),
          data: { distance: 10, duration: 600, maxSpeed: 80 },
        })),
      });

      // Grant the restricted USER an EMPTY group (no vehicles attached) → the
      // USER is grant-restricted but resolves to zero accessible vehicles.
      const emptyGroup = await ctx.prisma.group.create({
        data: { name: 'RBAC Empty Group', organizationId: ctx.orgId },
      });
      await ctx.prisma.userGroupGrant.create({
        data: { userId: ctx.restrictedUserId, groupId: emptyGroup.id, organizationId: ctx.orgId },
      });
    });

    afterEach(async () => {
      await ctx.prisma.group.deleteMany({ where: { organizationId: ctx.orgId } });
    });

    it('ADMIN sees org-wide OBJECTS data (sanity: data exists)', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/reports/generate',
        headers: adminHeaders(),
        payload: { reportType: 'OBJECTS', rowGroupBy: 'VEHICLE', ...REPORT_RANGE },
      });
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.rows.length).toBeGreaterThan(0);
      expect(body.totals.tripCount).toBe(3);
    });

    it('empty-grant USER gets ZERO rows from the OBJECTS report', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/reports/generate',
        headers: userHeaders(),
        payload: { reportType: 'OBJECTS', rowGroupBy: 'VEHICLE', ...REPORT_RANGE },
      });
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.rows).toEqual([]);
      expect(body.totals.eventCount).toBe(0);
      expect(body.totals.tripCount).toBe(0);
    });

    it('empty-grant USER gets ZERO rows from the EVENTS report', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/reports/generate',
        headers: userHeaders(),
        payload: {
          reportType: 'EVENTS',
          rowGroupBy: 'VEHICLE',
          eventTypes: ['trip'],
          ...REPORT_RANGE,
        },
      });
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.rows).toEqual([]);
      expect(body.totalCount).toBe(0);
    });
  });
});
