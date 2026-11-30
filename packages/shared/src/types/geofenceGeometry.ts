import { z } from 'zod';

// ============================================
// GeoJSON Types
// ============================================

/** Rings this long are matched per message with no bounding-box prefilter. */
export const MAX_POLYGON_VERTICES = 500;

export const GeoJSONPolygonSchema = z
  .object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))).min(1),
  })
  .superRefine((shape, ctx) => {
    if (shape.coordinates.length > 1) {
      // The matchers only ever read ring 0. Accepting holes would pretend
      // they exclude, so a holed polygon is rejected rather than silently
      // mis-matched.
      ctx.addIssue({
        code: 'custom',
        message: 'Polygons with holes are not supported',
        path: ['coordinates'],
      });
      return;
    }
    const ring = shape.coordinates[0] ?? [];
    if (ring.length > MAX_POLYGON_VERTICES) {
      ctx.addIssue({
        code: 'custom',
        message: `Too many vertices (max ${MAX_POLYGON_VERTICES})`,
        path: ['coordinates'],
      });
    }
    ring.forEach(([lon, lat], i) => {
      if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
        ctx.addIssue({
          code: 'custom',
          message: `Vertex ${i} is outside lon ±180 / lat ±90`,
          path: ['coordinates', 0, i],
        });
      }
    });
    if (ring.length > 0) {
      const [firstLon, firstLat] = ring[0];
      const [lastLon, lastLat] = ring[ring.length - 1];
      if (ring.length < 4 || firstLon !== lastLon || firstLat !== lastLat) {
        // A ring needs 3 distinct corners plus the closing repeat; anything
        // less is a line or a point, and ray-casting over it is undefined.
        ctx.addIssue({
          code: 'custom',
          message: 'Ring must close: at least 3 distinct corners with the first repeated last',
          path: ['coordinates'],
        });
      }
    }
  });
export type GeoJSONPolygon = z.infer<typeof GeoJSONPolygonSchema>;
