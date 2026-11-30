import { describe, expect, it } from 'vitest';
import { DEFAULT_FORM_VALUES, geofenceFormSchema } from '../types';

const parse = (overrides: Record<string, unknown>) =>
  geofenceFormSchema.safeParse({ ...DEFAULT_FORM_VALUES, name: 'Depot', ...overrides });

const messageFor = (overrides: Record<string, unknown>, field: string) => {
  const result = parse(overrides);
  return result.success ? undefined : result.error.issues.find((i) => i.path[0] === field)?.message;
};

describe('geofence form schema', () => {
  it('reads an emptied number field as not set, not as 0', () => {
    const result = parse({ alertMinDwell: '', alertMaxDwell: '', speedLimit: '', radius: '' });
    expect(result.success).toBe(true);
    expect(result.data?.alertMinDwell).toBeNull();
    expect(result.data?.speedLimit).toBeNull();
  });

  it('coerces the strings an input gives', () => {
    const result = parse({ speedLimit: '50', centerLat: '52.52' });
    expect(result.data?.speedLimit).toBe(50);
    expect(result.data?.centerLat).toBe(52.52);
  });

  it('reports each limit as a validation key', () => {
    expect(messageFor({ alertMinDwell: '0' }, 'alertMinDwell')).toBe('validation.dwellRange');
    expect(messageFor({ speedLimit: '400' }, 'speedLimit')).toBe('validation.speedLimitMax');
    expect(messageFor({ centerLat: '91' }, 'centerLat')).toBe('validation.latRange');
    expect(messageFor({ radius: '5' }, 'radius')).toBe('validation.radiusRange');
    expect(messageFor({ speedLimit: 'abc' }, 'speedLimit')).toBe('validation.number');
  });

  it('accepts a closed polygon and rejects one the map never closed', () => {
    const closed = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
          [0, 0],
        ],
      ],
    };
    expect(parse({ type: 'POLYGON', geometry: closed }).success).toBe(true);

    const open = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [10, 0],
          [10, 10],
        ],
      ],
    };
    expect(parse({ type: 'POLYGON', geometry: open }).success).toBe(false);
  });
});
