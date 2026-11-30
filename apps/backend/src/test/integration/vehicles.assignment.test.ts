import { describe, expect, it } from 'vitest';
import { describeIntegration, useVehiclesOrg } from './vehicles.fixtures.js';

describeIntegration('Vehicles API Integration', () => {
  const ctx = useVehiclesOrg('assignment');

  describe('Vehicle-Driver Assignment', () => {
    it('assigns driver to vehicle', async () => {
      const driver = await ctx.prisma.driver.create({
        data: {
          name: 'Test Driver',
          organizationId: ctx.orgId,
        },
      });

      const vehicle = await ctx.prisma.vehicle.create({
        data: {
          name: 'Assign Test',
          plateNumber: 'ASN001',
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'POST',
        url: `/v1/vehicles/${vehicle.id}/driver`,
        headers: ctx.headers(),
        payload: { driverId: driver.id },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.driver).toBeDefined();
      expect(body.driver.id).toBe(driver.id);
      expect(body.driver.name).toBe('Test Driver');
    });

    it('unassigns driver from vehicle', async () => {
      const driver = await ctx.prisma.driver.create({
        data: {
          name: 'Unassign Driver',
          organizationId: ctx.orgId,
        },
      });

      const vehicle = await ctx.prisma.vehicle.create({
        data: {
          name: 'Unassign Test',
          plateNumber: 'UNA001',
          organizationId: ctx.orgId,
        },
      });
      await ctx.prisma.driverAssignment.create({
        data: {
          organizationId: ctx.orgId,
          vehicleId: vehicle.id,
          driverId: driver.id,
          beganAt: new Date(),
        },
      });

      const response = await ctx.app.inject({
        method: 'DELETE',
        url: `/v1/vehicles/${vehicle.id}/driver`,
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(204);

      // Verify driver unassigned in database
      expect(
        await ctx.prisma.driverAssignment.count({ where: { vehicleId: vehicle.id, endedAt: null } })
      ).toBe(0);
    });

    it('does not assign a driver belonging to another organization (tenant isolation)', async () => {
      const vehicle = await ctx.prisma.vehicle.create({
        data: { name: 'Tenant A Vehicle', plateNumber: 'TA001', organizationId: ctx.orgId },
      });

      // A driver in a DIFFERENT organization
      const otherOrg = await ctx.prisma.organization.create({
        data: { name: 'Other Tenant', slug: `other-tenant-${Date.now()}` },
      });
      const foreignDriver = await ctx.prisma.driver.create({
        data: { name: 'Foreign Driver', organizationId: otherOrg.id },
      });

      try {
        const response = await ctx.app.inject({
          method: 'POST',
          url: `/v1/vehicles/${vehicle.id}/driver`,
          headers: ctx.headers(),
          payload: { driverId: foreignDriver.id },
        });

        // Cross-tenant driver must be rejected, not silently attached
        expect(response.statusCode).toBe(404);
        expect(await ctx.prisma.driverAssignment.count({ where: { vehicleId: vehicle.id } })).toBe(
          0
        );
      } finally {
        await ctx.prisma.driver.deleteMany({ where: { organizationId: otherOrg.id } });
        await ctx.prisma.organization.delete({ where: { id: otherOrg.id } });
      }
    });
  });
});
