import { describe, expect, it } from 'vitest';
import { describeIntegration, useDriversFixture } from './drivers.fixtures.js';

describeIntegration('Drivers API Integration', () => {
  const ctx = useDriversFixture('read');
  const { authHeaders } = ctx;

  describe('GET /v1/drivers', () => {
    it('returns empty list when no drivers', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/drivers',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual([]);
      expect(body.pagination.total).toBe(0);
    });

    it('returns drivers with pagination', async () => {
      // Create test drivers
      await ctx.prisma.driver.createMany({
        data: [
          { name: 'Driver 1', organizationId: ctx.testOrgId },
          { name: 'Driver 2', organizationId: ctx.testOrgId },
          { name: 'Driver 3', organizationId: ctx.testOrgId },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/drivers?limit=2',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
      expect(body.pagination.total).toBe(3);
      expect(body.pagination.totalPages).toBe(2);
    });

    it('filters drivers by search', async () => {
      await ctx.prisma.driver.createMany({
        data: [
          { name: 'John Smith', email: 'john@test.com', organizationId: ctx.testOrgId },
          { name: 'Jane Doe', email: 'jane@test.com', organizationId: ctx.testOrgId },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/drivers?search=John',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].name).toBe('John Smith');
    });
  });

  describe('POST /v1/drivers', () => {
    it('creates a driver with minimal data', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/drivers',
        headers: authHeaders(),
        payload: {
          name: 'New Driver',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('New Driver');
      expect(body.id).toBeDefined();
    });

    it('creates a driver with full data', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/drivers',
        headers: authHeaders(),
        payload: {
          name: 'Full Driver',
          phone: '+1234567890',
          email: 'driver@example.com',
          licenseNumber: 'DL123456',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Full Driver');
      expect(body.phone).toBe('+1234567890');
      expect(body.email).toBe('driver@example.com');
      expect(body.licenseNumber).toBe('DL123456');
    });

    it('returns 400 for missing required fields', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/drivers',
        headers: authHeaders(),
        payload: {
          // Missing name
          phone: '+1234567890',
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /v1/drivers/:id', () => {
    it('returns driver by id', async () => {
      const driver = await ctx.prisma.driver.create({
        data: {
          name: 'Get Test Driver',
          organizationId: ctx.testOrgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/drivers/${driver.id}`,
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(driver.id);
      expect(body.name).toBe('Get Test Driver');
    });

    it('returns 404 for non-existent driver', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/drivers/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
