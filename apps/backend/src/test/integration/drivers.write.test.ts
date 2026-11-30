import { describe, expect, it } from 'vitest';
import { describeIntegration, useDriversFixture } from './drivers.fixtures.js';

describeIntegration('Drivers API Integration', () => {
  const ctx = useDriversFixture('write');
  const { authHeaders } = ctx;

  describe('PATCH /v1/drivers/:id', () => {
    it('updates driver fields', async () => {
      const driver = await ctx.prisma.driver.create({
        data: {
          name: 'Original Name',
          organizationId: ctx.testOrgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/drivers/${driver.id}`,
        headers: authHeaders(),
        payload: {
          name: 'Updated Name',
          phone: '+9876543210',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Updated Name');
      expect(body.phone).toBe('+9876543210');
    });

    it('returns 404 for non-existent driver', async () => {
      const response = await ctx.app.inject({
        method: 'PATCH',
        url: '/v1/drivers/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: authHeaders(),
        payload: { name: 'New Name' },
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('DELETE /v1/drivers/:id', () => {
    it('deletes driver (soft delete)', async () => {
      const driver = await ctx.prisma.driver.create({
        data: {
          name: 'To Delete',
          organizationId: ctx.testOrgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'DELETE',
        url: `/v1/drivers/${driver.id}`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(204);

      // Verify soft deleted
      const deleted = await ctx.prisma.driver.findUnique({
        where: { id: driver.id },
      });
      expect(deleted?.archivedAt === null).toBe(false);
    });

    it('returns 404 for non-existent driver', async () => {
      const response = await ctx.app.inject({
        method: 'DELETE',
        url: '/v1/drivers/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('GET /v1/drivers/:id/vehicles', () => {
    it('returns the vehicle the driver is driving now', async () => {
      const driver = await ctx.prisma.driver.create({
        data: {
          name: 'Driver with Vehicles',
          organizationId: ctx.testOrgId,
        },
      });

      const [first, second] = await Promise.all(
        ['V001', 'V002'].map((plateNumber) =>
          ctx.prisma.vehicle.create({
            data: { name: `Vehicle ${plateNumber}`, plateNumber, organizationId: ctx.testOrgId },
          })
        )
      );
      // A driver is on one vehicle at a time: the earlier stint is closed.
      await ctx.prisma.driverAssignment.createMany({
        data: [
          {
            organizationId: ctx.testOrgId,
            vehicleId: first.id,
            driverId: driver.id,
            beganAt: new Date('2026-01-01T00:00:00Z'),
            endedAt: new Date('2026-01-02T00:00:00Z'),
          },
          {
            organizationId: ctx.testOrgId,
            vehicleId: second.id,
            driverId: driver.id,
            beganAt: new Date('2026-01-02T00:00:00Z'),
          },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/drivers/${driver.id}/vehicles`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.driverId).toBe(driver.id);
      expect(body.vehicles.map((v: { id: string }) => v.id)).toEqual([second.id]);
    });

    it('returns empty array when driver has no vehicles', async () => {
      const driver = await ctx.prisma.driver.create({
        data: {
          name: 'Driver without Vehicles',
          organizationId: ctx.testOrgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/drivers/${driver.id}/vehicles`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.driverId).toBe(driver.id);
      expect(body.vehicles).toEqual([]);
    });
  });
});
