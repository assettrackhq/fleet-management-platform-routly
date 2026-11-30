import { describe, expect, it } from 'vitest';
import type { TrackPoint } from '@/types';
import { boundsOfTrack } from './bounds';
import { DEFAULT_REGION, safeRegion } from './region';

describe('safeRegion', () => {
  it('falls back when there is no region', () => {
    expect(safeRegion()).toEqual(DEFAULT_REGION);
  });

  it('passes a usable region through', () => {
    const region = { latitude: 52.23, longitude: 21.01, zoom: 12 };
    expect(safeRegion(region)).toEqual(region);
  });

  it('rejects coordinates MapLibre would throw on', () => {
    // A zone with no geometry, a track with a broken point: these reach the
    // camera as NaN, and MapLibre answers by aborting the process.
    expect(safeRegion({ latitude: NaN, longitude: 21, zoom: 12 })).toEqual(DEFAULT_REGION);
    expect(safeRegion({ latitude: 52, longitude: Infinity, zoom: 12 })).toEqual(DEFAULT_REGION);
    expect(safeRegion({ latitude: 91, longitude: 21, zoom: 12 })).toEqual(DEFAULT_REGION);
    expect(safeRegion({ latitude: 52, longitude: -181, zoom: 12 })).toEqual(DEFAULT_REGION);
  });

  it('clamps the zoom rather than discarding the position', () => {
    // `16 - Math.log2(radius / 200)` with a radius of zero is -Infinity; the
    // centre is still good and is worth keeping.
    expect(safeRegion({ latitude: 52, longitude: 21, zoom: -Infinity })).toEqual({
      latitude: 52,
      longitude: 21,
      zoom: DEFAULT_REGION.zoom,
    });
    expect(safeRegion({ latitude: 52, longitude: 21, zoom: 99 }).zoom).toBe(20);
    expect(safeRegion({ latitude: 52, longitude: 21, zoom: 0 }).zoom).toBe(1);
  });
});

/**
 * A trip's map used to be framed on the route's first point at a fixed zoom, so
 * what the camera showed had nothing to do with how far the vehicle went.
 */
describe('boundsOfTrack', () => {
  const point = (lat: number, lon: number) =>
    ({ lat, lon, timestamp: '', speed: 0, course: 0, ignition: 1 }) as TrackPoint;

  it('holds every point of the route', () => {
    const bounds = boundsOfTrack([point(-6.9, 39.2), point(-6.8, 39.3), point(-6.85, 39.25)]);
    // [west, south, east, north] — MapLibre's order since v11.
    expect(bounds).toEqual([39.2, -6.9, 39.3, -6.8]);
  });

  it('gives a route that never moved a box with area, which MapLibre requires', () => {
    const [west, south, east, north] = boundsOfTrack([point(-6.9, 39.2), point(-6.9, 39.2)])!;
    expect(east).toBeGreaterThan(west);
    expect(north).toBeGreaterThan(south);
  });

  it('ignores points the tracker sent without a fix', () => {
    const bounds = boundsOfTrack([point(-6.9, 39.2), point(NaN, NaN), point(-6.8, 39.3)]);
    expect(bounds).toEqual([39.2, -6.9, 39.3, -6.8]);
  });

  it('has nothing to frame without a track', () => {
    expect(boundsOfTrack(undefined)).toBeNull();
    expect(boundsOfTrack([])).toBeNull();
  });
});
