import { describe, expect, it } from 'vitest';
import {
  describeIntegration,
  samplePolygonGeoJSON,
  useGeofencesOrg,
} from './geofences.fixtures.js';

describeIntegration('Geofences API Integration', () => {
  const ctx = useGeofencesOrg('type-switches');

  describe('type switches and cross-tenant guards', () => {
    it('rejects a type switch to CIRCLE without center and radius', async () => {
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'Switch Me',
          type: 'POLYGON',
          geometry: samplePolygonGeoJSON,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
        payload: { type: 'CIRCLE' },
      });

      expect(response.statusCode).toBe(400);
    });

    it('clears the stale half on a complete type switch', async () => {
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'Switch Me',
          type: 'POLYGON',
          geometry: samplePolygonGeoJSON,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
        payload: { type: 'CIRCLE', centerLat: 55.75, centerLon: 37.61, radius: 500 },
      });

      expect(response.statusCode).toBe(200);
      const stored = await ctx.prisma.geofence.findUnique({ where: { id: geofence.id } });
      expect(stored?.type).toBe('CIRCLE');
      expect(stored?.geometry).toBeNull();
    });

    it('rejects a group from another organisation', async () => {
      const other = await ctx.prisma.organization.upsert({
        where: { slug: 'test-geofences-foreign' },
        update: {},
        create: { name: 'Foreign', slug: 'test-geofences-foreign' },
      });
      const foreign = await ctx.prisma.geofenceGroup.create({
        data: { name: 'Theirs', organizationId: other.id },
      });

      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences',
        headers: ctx.headers(),
        payload: {
          name: 'Leak',
          type: 'CIRCLE',
          centerLat: 55.75,
          centerLon: 37.61,
          radius: 500,
          groupId: foreign.id,
        },
      });

      expect(response.statusCode).toBe(400);

      await ctx.prisma.geofenceGroup.deleteMany({ where: { organizationId: other.id } });
      await ctx.prisma.organization.deleteMany({ where: { id: other.id } });
    });

    it('matches a circle on the equator and the prime meridian', async () => {
      await ctx.prisma.geofence.create({
        data: {
          name: 'Null Island',
          type: 'CIRCLE',
          centerLat: 0,
          centerLon: 0,
          radius: 1000,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences/check-point',
        headers: ctx.headers(),
        payload: { lat: 0, lon: 0 },
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body).count).toBeGreaterThan(0);
    });

    it('does not swap lat and lon on an asymmetric polygon', async () => {
      // 20 wide, 10 tall: (lat 5, lon 15) is inside, (lat 15, lon 5) is not.
      // A lat/lon swap passes one and fails the other, so this catches it.
      await ctx.prisma.geofence.create({
        data: {
          name: 'Wide',
          type: 'POLYGON',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [20, 0],
                [20, 10],
                [0, 10],
                [0, 0],
              ],
            ],
          },
          organizationId: ctx.orgId,
        },
      });

      const inside = await ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences/check-point',
        headers: ctx.headers(),
        payload: { lat: 5, lon: 15 },
      });
      expect(JSON.parse(inside.body).count).toBeGreaterThan(0);

      const outside = await ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences/check-point',
        headers: ctx.headers(),
        payload: { lat: 15, lon: 5 },
      });
      expect(JSON.parse(outside.body).count).toBe(0);
    });
  });
});
