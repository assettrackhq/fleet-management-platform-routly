import { describe, expect, it } from 'vitest';
import { buildGeofenceUpdateData } from '../helpers.js';

describe('buildGeofenceUpdateData', () => {
  it('clears the stale polygon when switching to CIRCLE', () => {
    expect(
      buildGeofenceUpdateData({
        type: 'CIRCLE',
        centerLat: 55.75,
        centerLon: 37.61,
        radius: 500,
      })
    ).toMatchObject({ type: 'CIRCLE', geometry: null });
  });

  it('clears the stale circle when switching to POLYGON', () => {
    const geometry = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
          [0, 0],
        ],
      ],
    } as const;
    expect(buildGeofenceUpdateData({ type: 'POLYGON', geometry })).toMatchObject({
      type: 'POLYGON',
      centerLat: null,
      centerLon: null,
      radius: null,
    });
  });

  it('replaces the assigned vehicles through the join rows', () => {
    expect(buildGeofenceUpdateData({ vehicleIds: ['v1', 'v2'] })).toMatchObject({
      vehicleLinks: {
        deleteMany: {},
        createMany: {
          data: [{ vehicleId: 'v1' }, { vehicleId: 'v2' }],
        },
      },
    });
  });

  it('leaves both halves alone on a rename', () => {
    expect(buildGeofenceUpdateData({ name: 'New name' })).not.toHaveProperty('geometry');
  });
});
