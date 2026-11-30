import { type PrismaClient, RecordTargetType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { resolveRecordTarget } from '../resolveTarget.js';
import { auditTargetType, dbTargetType, RECORD_TYPES, type RecordType } from '../targets.js';

/**
 * The URL segment and the column it writes.
 *
 * Every note query filters on `targetType`, so a mapping that invents a value
 * the Postgres enum does not have fails the query rather than returning
 * nothing — and the two names for the `Event` table have to agree, or a note
 * pinned under one of them is invisible under the other.
 */
describe('dbTargetType', () => {
  it('only ever returns a value the RecordTargetType enum declares', () => {
    const declared = new Set<string>(Object.values(RecordTargetType));
    for (const type of RECORD_TYPES) {
      expect(declared, `${type} maps to ${dbTargetType(type)}`).toContain(dbTargetType(type));
    }
  });

  it('puts both names for an Event row in the same bucket', () => {
    // `resolveRecordTarget` reads `prisma.event` for `event` and `fuel-event`
    // alike: a fuel event is an Event row, so both names must address the
    // same notes. `auditTargetType` already collapses them.
    expect(dbTargetType('fuel-event')).toBe(dbTargetType('event'));
    expect(auditTargetType('fuel-event')).toBe(auditTargetType('event'));
  });
});

interface FakeEvent {
  id: string;
  type: string;
  organizationId: string;
}

interface EventWhere {
  id: string;
  Vehicle: { organizationId: string };
  type?: { in: string[] };
}

/** `prisma.event.findFirst` over an in-memory table, honouring the filters the resolver sends. */
function fakePrisma(events: FakeEvent[]): PrismaClient {
  const findFirst = async ({ where }: { where: EventWhere }) =>
    events.find(
      (event) =>
        event.id === where.id &&
        event.organizationId === where.Vehicle.organizationId &&
        (!where.type || where.type.in.includes(event.type))
    ) ?? null;
  return { event: { findFirst } } as unknown as PrismaClient;
}

describe('resolveRecordTarget for a fuel event', () => {
  const prisma = fakePrisma([
    { id: 'fill', type: 'FUEL_FILL', organizationId: 'org-a' },
    { id: 'drain', type: 'FUEL_DRAIN', organizationId: 'org-a' },
    { id: 'geofence', type: 'GEOFENCE', organizationId: 'org-a' },
    { id: 'foreign-fill', type: 'FUEL_FILL', organizationId: 'org-b' },
  ]);
  const resolve = (type: RecordType, id: string) =>
    resolveRecordTarget(prisma, 'org-a', type, id, {
      organizationId: 'org-a',
      role: 'ADMIN',
      userId: 'admin',
    });

  it('resolves a fill and a drain in the caller’s organisation', async () => {
    await expect(resolve('fuel-event', 'fill')).resolves.toEqual({
      organizationId: 'org-a',
      name: 'FUEL_FILL',
    });
    await expect(resolve('fuel-event', 'drain')).resolves.toMatchObject({ name: 'FUEL_DRAIN' });
  });

  it('answers 404 for a non-fuel event, like an unknown id', async () => {
    await expect(resolve('fuel-event', 'geofence')).rejects.toMatchObject({ statusCode: 404 });
    await expect(resolve('fuel-event', 'missing')).rejects.toMatchObject({ statusCode: 404 });
    // The generic `event` target still reaches it.
    await expect(resolve('event', 'geofence')).resolves.toMatchObject({ name: 'GEOFENCE' });
  });

  it('answers 404 for another organisation’s fuel event', async () => {
    await expect(resolve('fuel-event', 'foreign-fill')).rejects.toMatchObject({ statusCode: 404 });
  });
});
