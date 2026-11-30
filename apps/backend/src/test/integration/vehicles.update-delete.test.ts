import { describe, expect, it } from 'vitest';
import { describeIntegration, useVehiclesOrg } from './vehicles.fixtures.js';

describeIntegration('Vehicles API Integration', () => {
  const ctx = useVehiclesOrg('update-delete');

  describe('PATCH /v1/vehicles/:id', () => {
    it('updates vehicle fields', async () => {
      const vehicle = await ctx.prisma.vehicle.create({
        data: {
          name: 'Original Name',
          plateNumber: 'UPD001',
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/vehicles/${vehicle.id}`,
        headers: ctx.headers(),
        payload: {
          name: 'Updated Name',
          color: 'Red',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Updated Name');
      expect(body.color).toBe('Red');
      expect(body.plateNumber).toBe('UPD001'); // Unchanged
    });

    it('returns 404 for non-existent vehicle', async () => {
      const response = await ctx.app.inject({
        method: 'PATCH',
        url: '/v1/vehicles/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: ctx.headers(),
        payload: { name: 'New Name' },
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('DELETE /v1/vehicles/:id', () => {
    it('deletes vehicle (soft delete)', async () => {
      const vehicle = await ctx.prisma.vehicle.create({
        data: {
          name: 'To Delete',
          plateNumber: 'DEL001',
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'DELETE',
        url: `/v1/vehicles/${vehicle.id}`,
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(204);

      // Verify soft deleted
      const deleted = await ctx.prisma.vehicle.findUnique({
        where: { id: vehicle.id },
      });
      expect(deleted?.archivedAt === null).toBe(false);
    });

    it('returns 404 for non-existent vehicle', async () => {
      const response = await ctx.app.inject({
        method: 'DELETE',
        url: '/v1/vehicles/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
