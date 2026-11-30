import { describe, expect, it } from 'vitest';
import {
  CreateGeofenceSchema,
  GeoJSONPolygonSchema,
  MAX_POLYGON_VERTICES,
  UpdateGeofenceSchema,
} from '../types/geofences.js';

const square: [number, number][] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
  [0, 0],
];

const validPolygon = {
  name: 'Depot',
  type: 'POLYGON',
  geometry: { type: 'Polygon', coordinates: [square] },
} as const;

describe('GeoJSONPolygonSchema', () => {
  it('accepts a closed ring in range', () => {
    expect(GeoJSONPolygonSchema.safeParse({ type: 'Polygon', coordinates: [square] }).success).toBe(
      true
    );
  });

  it.each([
    [
      'open ring',
      [
        [0, 0],
        [1, 0],
        [1, 1],
      ],
    ],
    [
      'two points',
      [
        [0, 0],
        [0, 0],
      ],
    ],
    ['single point', [[0, 0]]],
  ])('rejects a %s', (_label, ring) => {
    expect(GeoJSONPolygonSchema.safeParse({ type: 'Polygon', coordinates: [ring] }).success).toBe(
      false
    );
  });

  it('rejects out-of-range vertices', () => {
    const bad: [number, number][] = [
      [0, 0],
      [200, 0],
      [1, 1],
      [0, 0],
    ];
    expect(GeoJSONPolygonSchema.safeParse({ type: 'Polygon', coordinates: [bad] }).success).toBe(
      false
    );
  });

  it('rejects holes and oversized rings', () => {
    expect(
      GeoJSONPolygonSchema.safeParse({ type: 'Polygon', coordinates: [square, square] }).success
    ).toBe(false);
    const big: [number, number][] = Array.from({ length: MAX_POLYGON_VERTICES + 1 }, (_, i) => [
      i % 180,
      0,
    ]);
    big.push(big[0]);
    expect(GeoJSONPolygonSchema.safeParse({ type: 'Polygon', coordinates: [big] }).success).toBe(
      false
    );
  });
});

describe('CreateGeofenceSchema', () => {
  it('accepts a valid polygon and a valid circle', () => {
    expect(CreateGeofenceSchema.safeParse(validPolygon).success).toBe(true);
    expect(
      CreateGeofenceSchema.safeParse({
        name: 'Yard',
        type: 'CIRCLE',
        centerLat: 55.75,
        centerLon: 37.61,
        radius: 500,
      }).success
    ).toBe(true);
  });
});

describe('UpdateGeofenceSchema', () => {
  it('accepts a rename without touching geometry', () => {
    expect(UpdateGeofenceSchema.safeParse({ name: 'New name' }).success).toBe(true);
  });

  it('rejects a type switch to CIRCLE without center and radius', () => {
    const parsed = UpdateGeofenceSchema.safeParse({ type: 'CIRCLE' });
    expect(parsed.success).toBe(false);
  });

  it('rejects a type switch to POLYGON without geometry', () => {
    const parsed = UpdateGeofenceSchema.safeParse({ type: 'POLYGON' });
    expect(parsed.success).toBe(false);
  });

  it('accepts a complete type switch', () => {
    expect(
      UpdateGeofenceSchema.safeParse({
        type: 'CIRCLE',
        centerLat: 0,
        centerLon: 0,
        radius: 100,
      }).success
    ).toBe(true);
  });
});
