import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { getCurrentDrivers } from '../currentDrivers.js';

interface IdFilter {
  in: string[];
}

interface Assignment {
  vehicleId: string;
  beganAt: Date;
  source: 'DEVICE_KEY' | 'MANUAL';
  Driver: { id: string; name: string };
}

/**
 * Postgres, with the query recorded.
 *
 * The list resolves current drivers over its whole candidate set to order by
 * them, so this is reached with a fleet's worth of ids rather than a page's.
 * Prisma spends one bind parameter per id in an `IN (...)`, and Postgres
 * stops at 65535 of them — so the batch widths are the point, not an
 * implementation detail.
 */
function fakePrisma(assignments: Assignment[] = []) {
  const assignmentWidths: number[] = [];
  const prisma = {
    driverAssignment: {
      findMany: ({ where }: { where: { vehicleId: IdFilter } }) => {
        assignmentWidths.push(where.vehicleId.in.length);
        const wanted = new Set(where.vehicleId.in);
        return Promise.resolve(assignments.filter((row) => wanted.has(row.vehicleId)));
      },
    },
  };
  return { prisma: prisma as unknown as PrismaClient, assignmentWidths };
}

const anna = { id: 'drv-anna', name: 'Anna' };

describe('getCurrentDrivers', () => {
  it('never puts a whole fleet into one IN list', async () => {
    const ids = Array.from({ length: 2500 }, (_, i) => `veh-${i}`);
    const { prisma, assignmentWidths } = fakePrisma();

    const result = await getCurrentDrivers(prisma, ids);

    expect(result.size).toBe(2500);
    expect(Math.max(...assignmentWidths)).toBeLessThanOrEqual(500);
  });

  it('answers the open interval, null when nobody drives', async () => {
    const began = new Date('2026-10-07T06:00:00.000Z');
    const { prisma } = fakePrisma([
      { vehicleId: 'v1', beganAt: began, source: 'DEVICE_KEY', Driver: anna },
    ]);

    const result = await getCurrentDrivers(prisma, ['v1', 'v2']);

    expect(result.get('v1')).toEqual({
      id: anna.id,
      name: anna.name,
      since: began.toISOString(),
      source: 'DEVICE_KEY',
    });
    expect(result.get('v2')).toBeNull();
  });

  it('asks nothing of the database for an empty page', async () => {
    const { prisma, assignmentWidths } = fakePrisma();

    expect((await getCurrentDrivers(prisma, [])).size).toBe(0);
    expect(assignmentWidths).toEqual([]);
  });
});
