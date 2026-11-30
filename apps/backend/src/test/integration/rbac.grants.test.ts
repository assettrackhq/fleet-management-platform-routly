import { beforeEach, describe, expect, it } from 'vitest';
import { describeIntegration, useRbacOrg } from './rbac.fixtures.js';

describeIntegration('RBAC Integration', () => {
  const ctx = useRbacOrg('grants');
  const { adminHeaders, userHeaders } = ctx;

  /**
   * This block used to assert the opposite — that an ungranted USER saw the
   * whole organisation — and `e8f0ebd2` reversed the default without updating
   * it, because the integration suite only runs behind
   * `RUN_INTEGRATION_TESTS=true` and CI was not running it.
   *
   * `RBAC_UNGRANTED_USER_ACCESS=organization` still restores the old behaviour
   * for a deployment mid-upgrade; that flag is covered by
   * `lib/rbac/__tests__/vehicleScope.test.ts` and is not re-tested here.
   */
  describe('(a) USER with no grants sees nothing', () => {
    it('returns an empty list rather than the org fleet', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?limit=50',
        headers: userHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.pagination.total).toBe(0);
      expect(body.data).toEqual([]);
    });

    it('cannot fetch detail of an org vehicle', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/vehicles/${ctx.vehicleB}`,
        headers: userHeaders(),
      });
      expect(response.statusCode).toBe(404);
    });
  });

  describe('(b) USER with one grant sees only the granted vehicle', () => {
    beforeEach(async () => {
      await ctx.prisma.userVehicleGrant.create({
        data: { userId: ctx.restrictedUserId, vehicleId: ctx.vehicleA, organizationId: ctx.orgId },
      });
    });

    it('list returns only the granted vehicle', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?limit=50',
        headers: userHeaders(),
      });
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.pagination.total).toBe(1);
      expect(body.data.map((v: { id: string }) => v.id)).toEqual([ctx.vehicleA]);
    });

    it('detail of the granted vehicle succeeds', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/vehicles/${ctx.vehicleA}`,
        headers: userHeaders(),
      });
      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body).id).toBe(ctx.vehicleA);
    });

    it('detail of a non-granted vehicle returns 404', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/vehicles/${ctx.vehicleB}`,
        headers: userHeaders(),
      });
      expect(response.statusCode).toBe(404);
    });
  });

  describe('(c) ADMIN always sees all', () => {
    beforeEach(async () => {
      // Even a grant on the admin must NOT restrict the admin.
      await ctx.prisma.userVehicleGrant.create({
        data: { userId: ctx.adminUserId, vehicleId: ctx.vehicleA, organizationId: ctx.orgId },
      });
    });

    it('list returns all 3 vehicles for ADMIN', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?limit=50',
        headers: adminHeaders(),
      });
      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body).pagination.total).toBe(3);
    });

    it('ADMIN can fetch detail of any vehicle', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/vehicles/${ctx.vehicleC}`,
        headers: adminHeaders(),
      });
      expect(response.statusCode).toBe(200);
    });
  });
});
