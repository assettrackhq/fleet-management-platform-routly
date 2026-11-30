import { describe, expect, it } from 'vitest';
import { describeIntegration, useGroupsFixture } from './groups.fixtures.js';

describeIntegration('Groups API Integration', () => {
  const ctx = useGroupsFixture('read');
  const { authHeaders } = ctx;

  describe('GET /v1/groups', () => {
    it('returns empty list when no groups', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/groups',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual([]);
      expect(body.pagination.total).toBe(0);
    });

    it('returns groups with pagination', async () => {
      // Create test groups
      await ctx.prisma.group.createMany({
        data: [
          { name: 'Group 1', organizationId: ctx.testOrgId },
          { name: 'Group 2', organizationId: ctx.testOrgId },
          { name: 'Group 3', organizationId: ctx.testOrgId },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/groups?limit=2',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
      expect(body.pagination.total).toBe(3);
      expect(body.pagination.totalPages).toBe(2);
    });

    it('filters groups by search', async () => {
      await ctx.prisma.group.createMany({
        data: [
          { name: 'Fleet Alpha', organizationId: ctx.testOrgId },
          { name: 'Fleet Beta', organizationId: ctx.testOrgId },
          { name: 'Delivery Team', organizationId: ctx.testOrgId },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/groups?search=Fleet',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
    });
  });

  describe('POST /v1/groups', () => {
    it('creates a group with minimal data', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/groups',
        headers: authHeaders(),
        payload: {
          name: 'New Group',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('New Group');
      expect(body.id).toBeDefined();
    });

    it('creates a group with description', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/groups',
        headers: authHeaders(),
        payload: {
          name: 'Descriptive Group',
          description: 'Test description',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Descriptive Group');
      expect(body.description).toBe('Test description');
    });

    it('returns 400 for missing required fields', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/groups',
        headers: authHeaders(),
        payload: {
          // Missing name
          color: '#FF5733',
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /v1/groups/:id', () => {
    it('returns group by id', async () => {
      const group = await ctx.prisma.group.create({
        data: {
          name: 'Get Test',
          organizationId: ctx.testOrgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/groups/${group.id}`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(group.id);
      expect(body.name).toBe('Get Test');
    });

    it('returns 404 for non-existent group', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/groups/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
