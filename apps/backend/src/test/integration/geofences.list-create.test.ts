import { describe, expect, it } from 'vitest';
import {
  describeIntegration,
  samplePolygonGeoJSON,
  useGeofencesOrg,
} from './geofences.fixtures.js';

describeIntegration('Geofences API Integration', () => {
  const ctx = useGeofencesOrg('list-create');

  describe('GET /v1/geofences', () => {
    it('returns empty list when no geofences', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/geofences',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual([]);
      expect(body.pagination.total).toBe(0);
    });

    it('returns geofences with pagination', async () => {
      // Create test geofences
      await ctx.prisma.geofence.createMany({
        data: [
          {
            name: 'Geofence 1',
            geometry: samplePolygonGeoJSON,
            type: 'POLYGON',
            organizationId: ctx.orgId,
          },
          {
            name: 'Geofence 2',
            geometry: samplePolygonGeoJSON,
            type: 'POLYGON',
            organizationId: ctx.orgId,
          },
          {
            name: 'Geofence 3',
            geometry: samplePolygonGeoJSON,
            type: 'POLYGON',
            organizationId: ctx.orgId,
          },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/geofences?limit=2',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
      expect(body.pagination.total).toBe(3);
      expect(body.pagination.totalPages).toBe(2);
    });

    it('filters geofences by search', async () => {
      await ctx.prisma.geofence.createMany({
        data: [
          {
            name: 'Office Zone',
            geometry: samplePolygonGeoJSON,
            type: 'POLYGON',
            organizationId: ctx.orgId,
          },
          {
            name: 'Warehouse Area',
            geometry: samplePolygonGeoJSON,
            type: 'POLYGON',
            organizationId: ctx.orgId,
          },
        ],
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/geofences?search=Office',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].name).toBe('Office Zone');
    });
  });

  describe('POST /v1/geofences', () => {
    it('creates a polygon geofence', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences',
        headers: ctx.headers(),
        payload: {
          name: 'Test Polygon',
          type: 'POLYGON',
          geometry: samplePolygonGeoJSON,
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Test Polygon');
      expect(body.id).toBeDefined();
      expect(body.type).toBe('POLYGON');
      expect(body.geometry).toBeDefined();
    });

    it('creates a circle geofence with radius', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences',
        headers: ctx.headers(),
        payload: {
          name: 'Test Circle',
          type: 'CIRCLE',
          centerLat: 52.52,
          centerLon: 13.405,
          radius: 1000, // 1km
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Test Circle');
      expect(body.type).toBe('CIRCLE');
      expect(body.centerLat).toBe(52.52);
      expect(body.centerLon).toBe(13.405);
      expect(body.radius).toBe(1000);
    });

    it('creates geofence with color and description', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences',
        headers: ctx.headers(),
        payload: {
          name: 'Colored Zone',
          type: 'POLYGON',
          geometry: samplePolygonGeoJSON,
          color: '#FF5733',
          description: 'Test description',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.color).toBe('#FF5733');
      expect(body.description).toBe('Test description');
    });

    it('returns 400 for missing required fields', async () => {
      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences',
        headers: ctx.headers(),
        payload: {
          name: 'Missing Geometry',
          type: 'POLYGON',
          // Missing geometry for POLYGON type
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });
});
