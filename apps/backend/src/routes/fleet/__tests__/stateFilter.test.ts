import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  holdsConfigured,
  matchesStatus,
  scopeToStates,
} from '../../../services/fleetStream/activeStates/index.js';

/** Two vehicles, both holding an open `overspeed`; `b` last raised a PANIC a minute ago. */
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
    $queryRaw: async () => [
      {
        vehicleId: 'b',
        id: 'e1',
        type: 'PANIC',
        timestamp: new Date(Date.now() - 60_000),
        data: null,
      },
    ],
  } as unknown as PrismaClient;
}

describe('scopeToStates', () => {
  const two = () => fakePrisma({ activityIn: [], vehicleIn: ['a', 'b'] });
  const where = { organizationId: 'o1' };

  it('keeps the where for statuses alone', async () => {
    const scoped = await scopeToStates(two(), where, { statuses: ['moving'], types: [], held: [] });
    expect(scoped.where).toBe(where);
    expect([...(scoped.match?.statuses ?? [])]).toEqual(['moving']);
  });

  it('narrows the where for configured states alone', async () => {
    const scoped = await scopeToStates(two(), where, {
      statuses: [],
      types: ['overspeed'],
      held: [],
    });
    expect((scoped.where.id as { in: string[] }).in).toEqual(['a', 'b']);
    expect(scoped.match).toBeUndefined();
  });

  it('takes a listed status or a held state when both are asked', async () => {
    const scoped = await scopeToStates(two(), where, {
      statuses: ['parked'],
      types: ['overspeed'],
      held: [],
    });
    expect(scoped.where).toBe(where);
    const match = scoped.match;
    if (!match) throw new Error('expected a match');
    expect(matchesStatus(match, 'parked', 'z')).toBe(true);
    expect(matchesStatus(match, 'moving', 'a')).toBe(true);
    expect(matchesStatus(match, 'moving', 'z')).toBe(false);
  });

  it('holds an explicit status beside the list', async () => {
    const listed = await scopeToStates(
      two(),
      where,
      { statuses: ['moving'], types: ['overspeed'], held: [] },
      'moving'
    );
    expect(listed.where).toBe(where);
    expect([...(listed.match?.statuses ?? [])]).toEqual(['moving']);

    const held = await scopeToStates(
      two(),
      where,
      { statuses: [], types: ['overspeed'], held: [] },
      'idle'
    );
    expect((held.where.id as { in: string[] }).in).toEqual(['a', 'b']);
    expect(held.match?.orIds).toBeUndefined();
  });

  it('narrows to the units still holding a listed POINT type', async () => {
    const scoped = await scopeToStates(two(), where, {
      statuses: [],
      types: [],
      held: [{ slug: 'panic', holdMinutes: 15 }],
    });
    expect((scoped.where.id as { in: string[] }).in).toEqual(['b']);
  });
});

describe('holdsConfigured', () => {
  const now = Date.parse('2026-10-07T12:00:00Z');
  const filter = { types: ['door-open'], held: [{ slug: 'panic', holdMinutes: 15 }] };
  const event = (minutesAgo: number, type = 'PANIC') => ({
    type,
    timestamp: new Date(now - minutesAgo * 60_000).toISOString(),
  });

  it('holds an open interval of a listed type', () => {
    expect(holdsConfigured(filter, [{ type: 'door-open' }], null, now)).toBe(true);
    expect(holdsConfigured(filter, [{ type: 'other' }], null, now)).toBe(false);
  });

  it('holds a listed POINT type while its last event is inside the window', () => {
    expect(holdsConfigured(filter, [], event(5), now)).toBe(true);
    expect(holdsConfigured(filter, [], event(20), now)).toBe(false);
    expect(holdsConfigured(filter, [], event(-1), now)).toBe(false);
    expect(holdsConfigured(filter, [], event(5, 'OTHER'), now)).toBe(false);
  });
});
