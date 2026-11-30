import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  loadOpenStates,
  narrowWhereToOpenStates,
  resolveStateFilter,
} from '../../../services/fleetStream/activeStates/index.js';
import { badRequest } from '../../../utils/httpErrors.js';
import { display, displays } from './activeStates.fixtures.js';

describe('resolveStateFilter', () => {
  it('maps system slugs to statuses and visits', () => {
    const all = displays();
    expect(resolveStateFilter(['moving'], all, badRequest)).toEqual({
      statuses: ['moving'],
      types: [],
      held: [],
    });
    expect(resolveStateFilter(['idling'], all, badRequest)).toEqual({
      statuses: ['idle'],
      types: [],
      held: [],
    });
    expect(resolveStateFilter(['in-geofence'], all, badRequest)).toEqual({
      statuses: [],
      types: ['geofence-visit'],
      held: [],
    });
    expect(resolveStateFilter(['door-open'], all, badRequest)).toEqual({
      statuses: [],
      types: ['door-open'],
      held: [],
    });
  });

  it('splits several slugs into statuses and open types, once each', () => {
    expect(
      resolveStateFilter(['parked', 'door-open', 'moving', 'parked'], displays(), badRequest)
    ).toEqual({ statuses: ['parked', 'moving'], types: ['door-open'], held: [] });
  });

  it('resolves a POINT type that holds, and refuses one that does not', () => {
    const points = displays();
    points.set('panic', display('panic', { holdMinutes: 15 }, { stateMode: 'POINT' }));
    points.set('blip', display('blip', {}, { stateMode: 'POINT' }));
    expect(resolveStateFilter(['panic', 'moving'], points, badRequest)).toEqual({
      statuses: ['moving'],
      types: [],
      held: [{ slug: 'panic', holdMinutes: 15 }],
    });
    expect(() => resolveStateFilter(['blip'], points, badRequest)).toThrow();
  });

  it('refuses unknown slugs, even beside known ones', () => {
    expect(() => resolveStateFilter(['nope'], displays(), badRequest)).toThrow();
    expect(() => resolveStateFilter(['moving', 'nope'], displays(), badRequest)).toThrow();
  });
});

describe('open-interval lookups', () => {
  function fakePrisma(seen: { activityIn: string[][]; vehicleIn: string[] }) {
    return {
      vehicle: {
        findMany: async () => seen.vehicleIn.map((id) => ({ id })),
      },
      activity: {
        findMany: async ({ where }: { where: { vehicleId: { in: string[] } } }) => {
          seen.activityIn.push(where.vehicleId.in);
          return where.vehicleId.in.map((vehicleId) => ({
            vehicleId,
            type: 'overspeed',
            begin: new Date('2026-10-07T12:00:00Z'),
          }));
        },
      },
    } as unknown as PrismaClient;
  }

  const ids = Array.from({ length: 1201 }, (_, index) => `v${index}`);

  it('reads a large fleet in bounded batches', async () => {
    // Prisma turns every id of an `IN (...)` into a bind parameter and
    // Postgres stops at 65535, so an unbounded lookup is the query that
    // throws rather than the one that is slow.
    const seen = { activityIn: [] as string[][], vehicleIn: ids };
    const rows = await loadOpenStates(fakePrisma(seen), ids);
    expect(rows).toHaveLength(ids.length);
    expect(seen.activityIn.map((batch) => batch.length)).toEqual([500, 500, 201]);
  });

  it('narrows a large candidate set in bounded batches', async () => {
    const seen = { activityIn: [] as string[][], vehicleIn: ids };
    const where = await narrowWhereToOpenStates(fakePrisma(seen), { organizationId: 'o1' }, [
      'overspeed',
    ]);
    expect(seen.activityIn.map((batch) => batch.length)).toEqual([500, 500, 201]);
    expect((where.id as { in: string[] }).in).toHaveLength(ids.length);
  });
});
