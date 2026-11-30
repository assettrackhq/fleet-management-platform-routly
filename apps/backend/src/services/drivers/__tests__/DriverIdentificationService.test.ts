import type { PrismaClient } from '@prisma/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { DriverIdentificationService } from '../DriverIdentificationService.js';

interface FakeDriver {
  id: string;
  driverKey: string | null;
  organizationId: string;
  archivedAt: Date | null;
}

/**
 * Minimal fake of the prisma.driver.findMany call used by the service.
 * Records every query so tests can assert cache behaviour (hit vs miss).
 */
function makeFakePrisma(drivers: FakeDriver[]) {
  const calls: Array<{ organizationId: string; driverKeys: string[] }> = [];

  const prisma = {
    driver: {
      findMany: async (args: {
        where: {
          organizationId: string;
          archivedAt: Date | null;
          driverKey: { in: string[] };
        };
        select: unknown;
      }) => {
        const { organizationId, archivedAt, driverKey } = args.where;
        calls.push({ organizationId, driverKeys: [...driverKey.in] });
        return drivers
          .filter(
            (d) =>
              d.organizationId === organizationId &&
              (archivedAt === undefined || d.archivedAt === archivedAt) &&
              d.driverKey !== null &&
              driverKey.in.includes(d.driverKey)
          )
          .map((d) => ({ id: d.id, driverKey: d.driverKey }));
      },
    },
  } as unknown as PrismaClient;

  return { prisma, calls };
}

describe('DriverIdentificationService', () => {
  const drivers: FakeDriver[] = [
    { id: 'driver-a', driverKey: 'KEY-A', organizationId: 'org-1', archivedAt: null },
    { id: 'driver-b', driverKey: 'KEY-B', organizationId: 'org-1', archivedAt: null },
    { id: 'driver-c', driverKey: 'KEY-A', organizationId: 'org-2', archivedAt: null },
    { id: 'driver-d', driverKey: 'KEY-D', organizationId: 'org-1', archivedAt: new Date() },
  ];

  let prisma: PrismaClient;
  let calls: Array<{ organizationId: string; driverKeys: string[] }>;
  let service: DriverIdentificationService;

  beforeEach(() => {
    const fake = makeFakePrisma(drivers);
    prisma = fake.prisma;
    calls = fake.calls;
    service = new DriverIdentificationService(prisma);
  });

  it('resolves a known key to its driver id', async () => {
    expect(await service.resolve('org-1', 'KEY-A')).toBe('driver-a');
    expect(await service.resolve('org-1', 'KEY-B')).toBe('driver-b');
  });

  it('returns null for an unknown or inactive key', async () => {
    expect(await service.resolve('org-1', 'KEY-MISSING')).toBeNull();
    // KEY-D belongs to an inactive driver.
    expect(await service.resolve('org-1', 'KEY-D')).toBeNull();
  });

  it('isolates resolution per organization', async () => {
    // Same key, different org -> different driver.
    expect(await service.resolve('org-1', 'KEY-A')).toBe('driver-a');
    expect(await service.resolve('org-2', 'KEY-A')).toBe('driver-c');
  });

  it('caches hits and misses (no repeat DB query within TTL)', async () => {
    await service.resolve('org-1', 'KEY-A');
    await service.resolve('org-1', 'KEY-MISSING');
    const callsAfterFirst = calls.length;

    // Repeats should hit the cache, not the DB.
    await service.resolve('org-1', 'KEY-A');
    await service.resolve('org-1', 'KEY-MISSING');
    expect(calls.length).toBe(callsAfterFirst);
  });

  it('batch-resolves with a single grouped query per organization', async () => {
    const result = await service.resolveBatch([
      { organizationId: 'org-1', driverKey: 'KEY-A' },
      { organizationId: 'org-1', driverKey: 'KEY-B' },
      { organizationId: 'org-1', driverKey: 'KEY-A' }, // duplicate
      { organizationId: 'org-2', driverKey: 'KEY-A' },
    ]);

    expect(result.get('org-1:KEY-A')).toBe('driver-a');
    expect(result.get('org-1:KEY-B')).toBe('driver-b');
    expect(result.get('org-2:KEY-A')).toBe('driver-c');

    // One query for org-1, one for org-2.
    expect(calls).toHaveLength(2);
    const org1Call = calls.find((c) => c.organizationId === 'org-1');
    expect(org1Call?.driverKeys.sort()).toEqual(['KEY-A', 'KEY-B']);
  });

  it('re-queries after invalidate', async () => {
    await service.resolve('org-1', 'KEY-A');
    const before = calls.length;

    service.invalidate('org-1', 'KEY-A');
    await service.resolve('org-1', 'KEY-A');
    expect(calls.length).toBe(before + 1);
  });

  it('re-queries after invalidateOrganization', async () => {
    await service.resolve('org-1', 'KEY-A');
    await service.resolve('org-1', 'KEY-B');
    const before = calls.length;

    service.invalidateOrganization('org-1');
    await service.resolve('org-1', 'KEY-A');
    await service.resolve('org-1', 'KEY-B');
    expect(calls.length).toBe(before + 2);
  });
});
