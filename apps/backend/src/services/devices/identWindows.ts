import type { PrismaClient } from '@prisma/client';

/** One stretch of a vehicle's history and the tracker that fed it. */
export interface IdentWindow {
  ident: string;
  from: Date;
  to: Date;
}

/**
 * Which tracker fed a vehicle, between `from` and `to`, oldest first.
 *
 * Telemetry is keyed by ident alone, so a vehicle's history is the segments of
 * its `device_assignment` rows clipped to the asked range, one store query per
 * segment. A device swap therefore never rewrites history: the old ident
 * answers for the time before it, the new one for the time after. A vehicle
 * with no assignment in the range, or whose devices have no ident yet, has no
 * segments, which is also what keeps a partner device's earlier owners out.
 */
export async function resolveIdentWindows(
  prisma: Pick<PrismaClient, 'deviceAssignment'>,
  vehicleId: string,
  from: Date,
  to: Date
): Promise<IdentWindow[]> {
  return (await resolveIdentWindowsBulk(prisma, [vehicleId], from, to)).get(vehicleId) ?? [];
}

/** `resolveIdentWindows` for many vehicles at once: one query, windows keyed by vehicle id. */
export async function resolveIdentWindowsBulk(
  prisma: Pick<PrismaClient, 'deviceAssignment'>,
  vehicleIds: string[],
  from: Date,
  to: Date
): Promise<Map<string, IdentWindow[]>> {
  const windows = new Map<string, IdentWindow[]>();
  if (vehicleIds.length === 0) return windows;
  const rows = await prisma.deviceAssignment.findMany({
    where: {
      vehicleId: { in: vehicleIds },
      beganAt: { lt: to },
      OR: [{ endedAt: null }, { endedAt: { gt: from } }],
      device: { ident: { not: null } },
    },
    orderBy: { beganAt: 'asc' },
    select: {
      vehicleId: true,
      beganAt: true,
      endedAt: true,
      device: { select: { ident: true } },
    },
  });
  for (const row of rows) {
    const ident = row.device.ident;
    const start = row.beganAt > from ? row.beganAt : from;
    const end = row.endedAt && row.endedAt < to ? row.endedAt : to;
    if (!ident || start >= end) continue;
    const own = windows.get(row.vehicleId) ?? [];
    own.push({ ident, from: start, to: end });
    windows.set(row.vehicleId, own);
  }
  return windows;
}

/**
 * The device installed in each vehicle at each moment, for many at once; the
 * id of the `device` row, null where none was installed.
 */
export async function deviceIdsAt(
  prisma: Pick<PrismaClient, 'deviceAssignment'>,
  points: ReadonlyArray<{ vehicleId: string; at: Date }>
): Promise<Array<string | null>> {
  if (points.length === 0) return [];
  const times = points.map((p) => p.at.getTime());
  const rows = await prisma.deviceAssignment.findMany({
    where: {
      vehicleId: { in: [...new Set(points.map((p) => p.vehicleId))] },
      beganAt: { lte: new Date(Math.max(...times)) },
      OR: [{ endedAt: null }, { endedAt: { gt: new Date(Math.min(...times)) } }],
    },
    select: { vehicleId: true, beganAt: true, endedAt: true, deviceId: true },
  });
  return points.map(
    (p) =>
      rows.find(
        (row) =>
          row.vehicleId === p.vehicleId &&
          row.beganAt <= p.at &&
          (row.endedAt === null || row.endedAt > p.at)
      )?.deviceId ?? null
  );
}

/**
 * The ident installed in each vehicle at each moment, for many at once: one
 * query, then the lookup is in memory. A statistic over a trip or an event
 * reads the tracker that was in the vehicle then, not the one it has now.
 * Null where no tracker with an ident was installed.
 */
export async function identsAt(
  prisma: Pick<PrismaClient, 'deviceAssignment'>,
  points: ReadonlyArray<{ vehicleId: string; at: Date }>
): Promise<Array<string | null>> {
  if (points.length === 0) return [];
  const times = points.map((p) => p.at.getTime());
  const rows = await prisma.deviceAssignment.findMany({
    where: {
      vehicleId: { in: [...new Set(points.map((p) => p.vehicleId))] },
      beganAt: { lte: new Date(Math.max(...times)) },
      OR: [{ endedAt: null }, { endedAt: { gt: new Date(Math.min(...times)) } }],
      device: { ident: { not: null } },
    },
    select: { vehicleId: true, beganAt: true, endedAt: true, device: { select: { ident: true } } },
  });
  return points.map(
    (p) =>
      rows.find(
        (row) =>
          row.vehicleId === p.vehicleId &&
          row.beganAt <= p.at &&
          (row.endedAt === null || row.endedAt > p.at)
      )?.device.ident ?? null
  );
}
