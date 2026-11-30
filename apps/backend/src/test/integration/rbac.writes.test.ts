import { beforeEach, describe, expect, it } from 'vitest';
import { describeIntegration, useRbacOrg } from './rbac.fixtures.js';

describeIntegration('RBAC Integration', () => {
  const ctx = useRbacOrg('writes');
  const { userHeaders } = ctx;

  /**
   * This block used to assert that a granted USER could rename their vehicle
   * and got a 404 on anyone else's. `121792fc` put `requireManagerForWrites`
   * on the whole fleet router, so the question is now settled one layer
   * earlier: a plain USER may change nothing, and never reaches the grant
   * check that would have answered 404.
   *
   * The grant check still runs inside the handlers as defence in depth. It is
   * exercised through the read paths in (b), which is where it is reachable.
   */
  describe('(d) a plain USER may change nothing in the fleet', () => {
    beforeEach(async () => {
      await ctx.prisma.userVehicleGrant.create({
        data: { userId: ctx.restrictedUserId, vehicleId: ctx.vehicleA, organizationId: ctx.orgId },
      });
    });

    it('PATCH of a granted vehicle is refused and does not mutate', async () => {
      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/vehicles/${ctx.vehicleA}`,
        headers: userHeaders(),
        payload: { name: 'Renamed A' },
      });
      expect(response.statusCode).toBe(403);

      const after = await ctx.prisma.vehicle.findUnique({ where: { id: ctx.vehicleA } });
      expect(after?.name).toBe('RBAC Vehicle A');
    });

    it('PATCH of a non-granted vehicle is refused and does not mutate', async () => {
      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/vehicles/${ctx.vehicleB}`,
        headers: userHeaders(),
        payload: { name: 'Should Not Apply' },
      });
      expect(response.statusCode).toBe(403);

      const after = await ctx.prisma.vehicle.findUnique({ where: { id: ctx.vehicleB } });
      expect(after?.name).toBe('RBAC Vehicle B');
    });

    it('DELETE of a non-granted vehicle is refused', async () => {
      const response = await ctx.app.inject({
        method: 'DELETE',
        url: `/v1/vehicles/${ctx.vehicleC}`,
        headers: userHeaders(),
      });
      expect(response.statusCode).toBe(403);

      const after = await ctx.prisma.vehicle.findUnique({ where: { id: ctx.vehicleC } });
      expect(after?.archivedAt === null).toBe(true);
    });

    it('a MANAGER, who the fleet routes are for, can rename a vehicle', async () => {
      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/vehicles/${ctx.vehicleB}`,
        headers: { ...userHeaders(), 'x-test-role': 'MANAGER' },
        payload: { name: 'Renamed B' },
      });
      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body).name).toBe('Renamed B');
    });
  });

  describe('group grants expand to vehicles in the group', () => {
    let groupId: string;

    beforeEach(async () => {
      const group = await ctx.prisma.group.create({
        data: { name: 'RBAC Group', organizationId: ctx.orgId },
      });
      groupId = group.id;
      await ctx.prisma.vehicle.update({ where: { id: ctx.vehicleB }, data: { groupId } });
      await ctx.prisma.userGroupGrant.create({
        data: { userId: ctx.restrictedUserId, groupId, organizationId: ctx.orgId },
      });
    });

    it('USER sees vehicles belonging to the granted group', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?limit=50',
        headers: userHeaders(),
      });
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.map((v: { id: string }) => v.id)).toEqual([ctx.vehicleB]);
    });

    it('USER can see the granted group but not others', async () => {
      const listed = await ctx.app.inject({
        method: 'GET',
        url: '/v1/groups?limit=50',
        headers: userHeaders(),
      });
      expect(listed.statusCode).toBe(200);
      const body = JSON.parse(listed.body);
      expect(body.data.map((g: { id: string }) => g.id)).toEqual([groupId]);
    });
  });
});
