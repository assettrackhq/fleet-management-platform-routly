import { describe, expect, it } from 'vitest';
import {
  describeIntegration,
  samplePolygonGeoJSON,
  useGeofencesOrg,
} from './geofences.fixtures.js';

describeIntegration('Geofences API Integration', () => {
  const ctx = useGeofencesOrg('item');

  describe('GET /v1/geofences/:id', () => {
    it('returns geofence by id', async () => {
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'Get Test',
          type: 'POLYGON',
          geometry: samplePolygonGeoJSON,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(geofence.id);
      expect(body.name).toBe('Get Test');
    });

    it('returns 404 for non-existent geofence', async () => {
      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/geofences/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('PATCH /v1/geofences/:id', () => {
    it('updates geofence fields', async () => {
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'Original Name',
          type: 'POLYGON',
          geometry: samplePolygonGeoJSON,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
        payload: {
          name: 'Updated Name',
          color: '#00FF00',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Updated Name');
      expect(body.color).toBe('#00FF00');
    });

    it('updates geofence geometry', async () => {
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'Geometry Update Test',
          type: 'POLYGON',
          geometry: samplePolygonGeoJSON,
          organizationId: ctx.orgId,
        },
      });

      const newPolygon = {
        type: 'Polygon' as const,
        coordinates: [
          [
            [0, 0],
            [20, 0],
            [20, 20],
            [0, 20],
            [0, 0],
          ],
        ],
      };

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
        payload: {
          geometry: newPolygon,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.geometry).toBeDefined();
    });

    it('returns 404 for non-existent geofence', async () => {
      const response = await ctx.app.inject({
        method: 'PATCH',
        url: '/v1/geofences/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: ctx.headers(),
        payload: { name: 'New Name' },
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('DELETE /v1/geofences/:id', () => {
    it('deletes geofence', async () => {
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'To Delete',
          type: 'POLYGON',
          geometry: samplePolygonGeoJSON,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'DELETE',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(204);

      // Verify deleted
      const deleted = await ctx.prisma.geofence.findUnique({
        where: { id: geofence.id },
      });
      expect(deleted).toBeNull();
    });

    it('returns 404 for non-existent geofence', async () => {
      const response = await ctx.app.inject({
        method: 'DELETE',
        url: '/v1/geofences/e5248358-6274-505d-9fc5-e96e60d8c683',
        headers: ctx.headers(),
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
