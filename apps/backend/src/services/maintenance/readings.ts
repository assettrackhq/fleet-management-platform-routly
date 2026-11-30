import type { PrismaClient } from '@prisma/client';

/**
 * What a set of vehicles reads right now.
 *
 * One query for the whole set rather than one per plan: a fleet with six plans
 * on forty vehicles is two hundred and forty rows of the same two accumulators,
 * and the reminder tick reads every plan there is.
 *
 * `raw + offset` is the reading, the same arithmetic the accumulator route
 * does — `offset` is the correction from a calibration and is never folded into
 * `raw`.
 */

export interface Readings {
  odometerMeters: number;
  engineSeconds: number;
  /** A missing accumulator row is not a zero reading. Absent means unknown. */
  hasOdometer?: boolean;
  hasEngineSeconds?: boolean;
}

const ZERO: Readings = {
  odometerMeters: 0,
  engineSeconds: 0,
  hasOdometer: false,
  hasEngineSeconds: false,
};

export async function readingsFor(
  { prisma }: { prisma: PrismaClient },
  vehicleIds: string[]
): Promise<Map<string, Readings>> {
  const readings = new Map<string, Readings>();
  if (vehicleIds.length === 0) return readings;

  const rows = await prisma.vehicleAccumulator.findMany({
    where: { vehicleId: { in: vehicleIds } },
    select: { vehicleId: true, kind: true, raw: true, offset: true },
  });

  for (const row of rows) {
    const current = readings.get(row.vehicleId) ?? { ...ZERO };
    if (row.kind === 'ODOMETER') {
      current.odometerMeters = row.raw + row.offset;
      current.hasOdometer = true;
    } else {
      current.engineSeconds = row.raw + row.offset;
      current.hasEngineSeconds = true;
    }
    readings.set(row.vehicleId, current);
  }

  // A vehicle that has never reported has no row at all. The zeros stay for
  // callers that only need a number, but the flags say what they are: absent.
  for (const id of vehicleIds) {
    if (!readings.has(id)) readings.set(id, { ...ZERO });
  }

  return readings;
}
