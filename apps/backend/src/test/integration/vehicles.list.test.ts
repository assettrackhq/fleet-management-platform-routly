import { describe, expect, it } from 'vitest';
import { describeIntegration, useVehiclesOrg } from './vehicles.fixtures.js';

describeIntegration('Vehicles API Integration', () => {
  const ctx = useVehiclesOrg('list');

  describe('GET /v1/vehicles', () => {
    it('returns empty list when no vehicles', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual([]);
      expect(body.pagination.total).toBe(0);
    });

    it('returns vehicles with pagination', async () => {
      // Create test vehicles
      await ctx.prisma.vehicle.createMany({
        data: [
          { name: 'Vehicle 1', plateNumber: 'V001', organizationId: ctx.orgId },
          { name: 'Vehicle 2', plateNumber: 'V002', organizationId: ctx.orgId },
          { name: 'Vehicle 3', plateNumber: 'V003', organizationId: ctx.orgId },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?limit=2',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
      expect(body.pagination.total).toBe(3);
      expect(body.pagination.totalPages).toBe(2);
    });

    it('filters vehicles by search', async () => {
      await ctx.prisma.vehicle.createMany({
        data: [
          { name: 'Toyota Camry', plateNumber: 'ABC123', organizationId: ctx.orgId },
          { name: 'Honda Accord', plateNumber: 'XYZ789', organizationId: ctx.orgId },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?search=Toyota',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].name).toBe('Toyota Camry');
    });

    it('orders by name in both directions', async () => {
      // limit=50 keeps the cache key off the file's first read: the list is
      // cached per URL for ~10s, and an explicit-default URL would otherwise
      // collide with it and read stale emptiness.
      await ctx.prisma.vehicle.createMany({
        data: [
          { name: 'Bravo', plateNumber: 'B1', organizationId: ctx.orgId },
          { name: 'Alpha', plateNumber: 'A1', organizationId: ctx.orgId },
          { name: 'Charlie', plateNumber: 'C1', organizationId: ctx.orgId },
        ],
      });

      const asc = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?sort=name&dir=asc&limit=50',
        headers: ctx.headers(),
      });
      expect(JSON.parse(asc.body).data.map((v: { name: string }) => v.name)).toEqual([
        'Alpha',
        'Bravo',
        'Charlie',
      ]);

      const desc = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?sort=name&dir=desc&limit=50',
        headers: ctx.headers(),
      });
      expect(JSON.parse(desc.body).data.map((v: { name: string }) => v.name)).toEqual([
        'Charlie',
        'Bravo',
        'Alpha',
      ]);
    });

    it('reads a telemetry order without telemetry and rejects an unknown one', async () => {
      await ctx.prisma.vehicle.createMany({
        data: [
          { name: 'Bravo', plateNumber: 'B1', organizationId: ctx.orgId },
          { name: 'Alpha', plateNumber: 'A1', organizationId: ctx.orgId },
        ],
      });

      // No positions or stats in this environment, so every row ties and the
      // name tiebreak decides — the point is the wiring, not the values.
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?sort=trips&dir=desc&limit=50',
        headers: ctx.headers(),
      });
      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body).data.map((v: { name: string }) => v.name)).toEqual([
        'Alpha',
        'Bravo',
      ]);

      const bad = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?sort=everything&dir=sideways',
        headers: ctx.headers(),
      });
      expect(bad.statusCode).toBe(400);
    });
  });
});
