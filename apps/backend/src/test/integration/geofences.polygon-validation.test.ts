import { describe, expect, it } from 'vitest';
import {
  describeIntegration,
  samplePolygonGeoJSON,
  useGeofencesOrg,
} from './geofences.fixtures.js';

describeIntegration('Geofences API Integration', () => {
  const ctx = useGeofencesOrg('polygon-validation');

  describe('polygon validation', () => {
    async function postPolygon(name: string, coordinates: number[][][]) {
      return ctx.app.inject({
        method: 'POST',
        url: '/v1/geofences',
        headers: ctx.headers(),
        payload: { name, type: 'POLYGON', geometry: { type: 'Polygon', coordinates } },
      });
    }

    it('rejects a polygon with holes — matchers only ever read ring 0', async () => {
      const response = await postPolygon('Holed', [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
          [0, 0],
        ],
        [
          [2, 2],
          [4, 2],
          [4, 4],
          [2, 4],
          [2, 2],
        ],
      ]);

      expect(response.statusCode).toBe(400);
    });

    it('rejects a ring that does not close', async () => {
      const response = await postPolygon('Open', [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
        ],
      ]);

      expect(response.statusCode).toBe(400);
    });

    it('rejects vertices outside lon ±180 / lat ±90', async () => {
      const response = await postPolygon('Offworld', [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [200, 10],
          [0, 0],
        ],
      ]);

      expect(response.statusCode).toBe(400);
    });

    it('rejects rings past the vertex cap', async () => {
      const ring: number[][] = [];
      for (let i = 0; i <= 500; i++) {
        const angle = (i / 500) * 2 * Math.PI;
        ring.push([10 + 5 * Math.cos(angle), 10 + 5 * Math.sin(angle)]);
      }
      ring.push([...ring[0]]);

      const response = await postPolygon('Big', [ring]);

      expect(response.statusCode).toBe(400);
    });

    it('rejects a type switch to POLYGON without geometry', async () => {
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'Switch Me',
          type: 'CIRCLE',
          centerLat: 55.75,
          centerLon: 37.61,
          radius: 500,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
        payload: { type: 'POLYGON' },
      });

      expect(response.statusCode).toBe(400);
    });

    it('clears the stale half on a complete switch to POLYGON', async () => {
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'Switch Me',
          type: 'CIRCLE',
          centerLat: 55.75,
          centerLon: 37.61,
          radius: 500,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
        payload: { type: 'POLYGON', geometry: samplePolygonGeoJSON },
      });

      expect(response.statusCode).toBe(200);
      const stored = await ctx.prisma.geofence.findUnique({ where: { id: geofence.id } });
      expect(stored?.type).toBe('POLYGON');
      expect(stored?.centerLat).toBeNull();
      expect(stored?.centerLon).toBeNull();
      expect(stored?.radius).toBeNull();
    });

    it('rejects a foreign group on update, not just on create', async () => {
      const other = await ctx.prisma.organization.upsert({
        where: { slug: 'test-geofences-foreign-patch' },
        update: {},
        create: { name: 'Foreign Patch', slug: 'test-geofences-foreign-patch' },
      });
      const foreign = await ctx.prisma.geofenceGroup.create({
        data: { name: 'Theirs', organizationId: other.id },
      });
      const geofence = await ctx.prisma.geofence.create({
        data: {
          name: 'Regroup Me',
          type: 'CIRCLE',
          centerLat: 55.75,
          centerLon: 37.61,
          radius: 500,
          organizationId: ctx.orgId,
        },
      });

      const response = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/geofences/${geofence.id}`,
        headers: ctx.headers(),
        payload: { groupId: foreign.id },
      });

      expect(response.statusCode).toBe(400);

      await ctx.prisma.geofence.deleteMany({ where: { organizationId: ctx.orgId } });
      await ctx.prisma.geofenceGroup.deleteMany({ where: { organizationId: other.id } });
      await ctx.prisma.organization.deleteMany({ where: { id: other.id } });
    });
  });
});
