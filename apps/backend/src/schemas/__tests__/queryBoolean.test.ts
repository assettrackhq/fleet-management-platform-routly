import { describe, expect, it } from 'vitest';
import { listQuery } from '../../routes/activities/query.js';
import { vehicleNeighboursQuerySchema } from '../../routes/vehicles/schemas.js';
import { queryBoolean } from '../common.js';

/**
 * `?active=false` used to mean true: `z.coerce.boolean()` reads any non-empty
 * string as true. The neighbours route has no Ajv querystring in front of its
 * Zod, so the raw text reached the schema and the flag inverted.
 */
describe('queryBoolean', () => {
  const flag = queryBoolean('A flag.');

  it('reads the wire text as the boolean it spells', () => {
    expect(flag.parse('false')).toBe(false);
    expect(flag.parse('true')).toBe(true);
    expect(flag.parse('0')).toBe(false);
    expect(flag.parse('1')).toBe(true);
  });

  it('passes through a boolean Ajv already coerced, and an absent flag', () => {
    expect(flag.parse(false)).toBe(false);
    expect(flag.parse(true)).toBe(true);
    expect(flag.parse(undefined)).toBeUndefined();
  });

  it('refuses text it does not know rather than calling it true', () => {
    expect(flag.safeParse('maybe').success).toBe(false);
  });

  it('is what the activity and vehicle filters parse', () => {
    expect(listQuery.parse({ active: 'false' }).active).toBe(false);
    expect(listQuery.parse({ active: 'true' }).active).toBe(true);
    expect(vehicleNeighboursQuerySchema.parse({ isActive: 'false' }).isActive).toBe(false);
  });
});
