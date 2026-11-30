import { describe, expect, it } from 'vitest';
import { describeIntegration, useGroupsFixture } from './groups.fixtures.js';

describeIntegration('Groups API Integration', () => {
  const ctx = useGroupsFixture('write');
  const { authHeaders } = ctx;

  describe('PATCH /v1/groups/:id', () => {
    it('updates group fields', async () => {
      const group = await ctx.prisma.group.create({
        data: {
          name: 'Original Name',
          organizationId: ctx.testOrgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/groups/${group.id}`,
        headers: authHeaders(),
        payload: {
          name: 'Updated Name',
          description: 'Updated description',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Updated Name');
      expect(body.description).toBe('Updated description');
    });

    it('returns 404 for non-existent group', async () => {
      const response = await ctx.app.inject({
        method: 'PATCH',
        url: '/v1/groups/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: authHeaders(),
        payload: { name: 'New Name' },
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('DELETE /v1/groups/:id', () => {
    it('deletes group', async () => {
      const group = await ctx.prisma.group.create({
        data: {
          name: 'To Delete',
          organizationId: ctx.testOrgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'DELETE',
        url: `/v1/groups/${group.id}`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(204);

      // Verify deleted
      const deleted = await ctx.prisma.group.findUnique({
        where: { id: group.id },
      });
      expect(deleted).toBeNull();
    });

    it('returns 404 for non-existent group', async () => {
      const response = await ctx.app.inject({
        method: 'DELETE',
        url: '/v1/groups/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('Group-Vehicle Relations', () => {
    it('returns vehicles in a group', async () => {
      const group = await ctx.prisma.group.create({
        data: {
          name: 'Group with Vehicles',
          organizationId: ctx.testOrgId,
        },
      });

      await ctx.prisma.vehicle.createMany({
        data: [
          {
            name: 'Vehicle 1',
            plateNumber: 'G001',
            groupId: group.id,
            organizationId: ctx.testOrgId,
          },
          {
            name: 'Vehicle 2',
            plateNumber: 'G002',
            groupId: group.id,
            organizationId: ctx.testOrgId,
          },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/groups/${group.id}`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.vehicleCount).toBe(2);
    });

    it('lists vehicles filtered by group', async () => {
      const group = await ctx.prisma.group.create({
        data: {
          name: 'Filter Group',
          organizationId: ctx.testOrgId,
        },
      });

      await ctx.prisma.vehicle.createMany({
        data: [
          {
            name: 'In Group',
            plateNumber: 'FG01',
            groupId: group.id,
            organizationId: ctx.testOrgId,
          },
          { name: 'No Group', plateNumber: 'FG02', organizationId: ctx.testOrgId },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/vehicles?groupId=${group.id}`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].name).toBe('In Group');
    });
  });
});
