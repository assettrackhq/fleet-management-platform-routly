import { describe, expect, it } from 'vitest';
import { describeIntegration, useVehiclesOrg } from './vehicles.fixtures.js';

describeIntegration('Vehicles API Integration', () => {
  const ctx = useVehiclesOrg('create-read');

  describe('POST /v1/vehicles', () => {
    it('creates a vehicle with minimal data', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/vehicles',
        headers: ctx.headers(),
        payload: {
          name: 'New Vehicle',
          plateNumber: 'NEW001',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('New Vehicle');
      expect(body.plateNumber).toBe('NEW001');
      expect(body.id).toBeDefined();
    });

    it('creates a vehicle with full data', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/vehicles',
        headers: ctx.headers(),
        payload: {
          name: 'Full Vehicle',
          plateNumber: 'FULL001',
          brand: 'BMW',
          model: 'X5',
          year: 2023,
          color: 'Black',
          fuelTankVolume: 85,
          speedLimit: 120,
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.brand).toBe('BMW');
      expect(body.model).toBe('X5');
      expect(body.year).toBe(2023);
      expect(body.fuelTankVolume).toBe(85);
    });

    it('returns 400 for missing required fields', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/vehicles',
        headers: ctx.headers(),
        payload: {
          name: 'No Plate',
          // Missing plateNumber
        },
      });

      expect(response.statusCode).toBe(400);
    });

    it('returns 400 for invalid year', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/vehicles',
        headers: ctx.headers(),
        payload: {
          name: 'Invalid Year',
          plateNumber: 'INV001',
          year: 1800, // Too old
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /v1/vehicles/:id', () => {
    it('returns vehicle by id', async () => {
      const vehicle = await ctx.prisma.vehicle.create({
        data: {
          name: 'Get Test',
          plateNumber: 'GET001',
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/vehicles/${vehicle.id}`,
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(vehicle.id);
      expect(body.name).toBe('Get Test');
    });

    it('returns 404 for non-existent vehicle', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
