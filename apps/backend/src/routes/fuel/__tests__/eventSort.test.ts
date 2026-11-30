import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { FUEL_EVENT_SORTS, fuelEventOrderBy } from '../../../services/fuel/eventSort.js';
import { fuelEventsQuerySchema } from '../schemas.js';

const volume = Prisma.sql`e.volume`;

/**
 * The order is built from a whitelist, never from the caller's string: only a
 * key in `FUEL_EVENT_SORTS` reaches the SQL, and every order ends on the id so
 * a paged list cannot repeat one event and drop another.
 */
describe('fuel event order', () => {
  it('leads with the requested column and ends on the id', () => {
    expect(fuelEventOrderBy('vehicle', 'asc', volume).sql).toBe(
      'v.name ASC, e.timestamp DESC, e.id ASC'
    );
    expect(fuelEventOrderBy('driver', 'desc', volume).sql).toBe(
      '"driverName" DESC, e.timestamp DESC, e.id ASC'
    );
    expect(fuelEventOrderBy('type', 'asc', volume).sql).toBe(
      'e.type ASC, e.timestamp DESC, e.id ASC'
    );
    expect(fuelEventOrderBy('volume', 'desc', volume).sql).toBe(
      'e.volume DESC, e.timestamp DESC, e.id ASC'
    );
    expect(fuelEventOrderBy('timestamp', 'asc', volume).sql).toBe('e.timestamp ASC, e.id ASC');
  });

  it('takes the path and direction from the query, defaulting to newest first', () => {
    const base = { from: '2026-10-01T00:00:00.000Z', to: '2026-10-10T00:00:00.000Z' };
    expect(fuelEventsQuerySchema.parse(base)).toMatchObject({ sort: 'timestamp', dir: 'desc' });
    expect(fuelEventsQuerySchema.parse({ ...base, sort: 'volume', dir: 'asc' })).toMatchObject({
      sort: 'volume',
      dir: 'asc',
    });
    expect(fuelEventsQuerySchema.safeParse({ ...base, sort: 'level' }).success).toBe(false);
    expect(fuelEventsQuerySchema.safeParse({ ...base, dir: 'up' }).success).toBe(false);
    expect(FUEL_EVENT_SORTS).not.toContain('location');
  });
});
