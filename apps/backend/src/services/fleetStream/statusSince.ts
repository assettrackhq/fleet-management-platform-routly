import type { PrismaClient } from '@prisma/client';
import type { VehicleStatus } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { inIdBatches } from './activeStates/load.js';

/**
 * Since when a vehicle has been in its current status, from the intervals
 * the calculators already write — indexed queries, no telemetry scan.
 *
 * - moving: the open trip began then; idle: the open idle interval did.
 * - parked: the open parking interval began then, or else the newest trip or
 *   idle interval ended then.
 * - offline: the vehicle went silent at its last message.
 *
 * Null when the intervals do not say: a vehicle the engine has not processed
 * yet, or a status the telemetry reached before the calculator caught up.
 *
 * One resolver for the vehicle page and the fleet's live rows: the loaders
 * fetch, `resolveStatusSince` decides.
 */

const OPEN_TYPE: Record<Exclude<VehicleStatus, 'offline'>, string> = {
  moving: 'trip',
  idle: 'idle',
  parked: 'parking',
};

const CLOSED_TYPES = ['trip', 'idle'];

export interface StatusSinceSources {
  /** The vehicle's open intervals; only the status's own type is read. */
  open: ReadonlyArray<{ type: string; begin: Date }>;
  /** End of the newest closed trip or idle interval. */
  lastClosedEnd?: Date | null;
}

function openBegin(status: VehicleStatus, open: StatusSinceSources['open']): Date | null {
  if (status === 'offline') return null;
  const type = OPEN_TYPE[status];
  let newest: Date | null = null;
  for (const row of open) {
    if (row.type === type && (!newest || row.begin > newest)) newest = row.begin;
  }
  return newest;
}

export function resolveStatusSince(
  status: VehicleStatus,
  lastSeen: string | null,
  sources: StatusSinceSources
): string | null {
  if (status === 'offline') return lastSeen;
  const begin = openBegin(status, sources.open);
  if (begin) return begin.toISOString();
  if (status !== 'parked') return null;
  return sources.lastClosedEnd?.toISOString() ?? null;
}

/** Whether `resolveStatusSince` needs the closed-interval fallback. */
export function needsLastClosedEnd(
  status: VehicleStatus,
  open: StatusSinceSources['open']
): boolean {
  return status === 'parked' && !openBegin(status, open);
}

/**
 * Newest closed trip or idle end per vehicle, one grouped query per id batch.
 * note: reads each vehicle's whole trip/idle history (no index on `end`);
 * callers pass only parked vehicles without an open parking interval.
 */
export async function loadLastClosedEnds(
  prisma: PrismaClient,
  vehicleIds: string[]
): Promise<Map<string, Date>> {
  const ends = new Map<string, Date>();
  await inIdBatches(vehicleIds, async (batch) => {
    const rows = await prisma.activity.groupBy({
      by: ['vehicleId'],
      where: { vehicleId: { in: batch }, type: { in: CLOSED_TYPES }, end: { not: null } },
      _max: { end: true },
    });
    for (const row of rows) if (row._max.end) ends.set(row.vehicleId, row._max.end);
  });
  return ends;
}

export async function statusSince(
  fastify: FastifyInstance,
  vehicleId: string,
  status: VehicleStatus,
  lastSeen: string | null
): Promise<string | null> {
  if (status === 'offline') return lastSeen;

  const open = await fastify.prisma.activity.findMany({
    where: { vehicleId, type: OPEN_TYPE[status], end: null },
    select: { type: true, begin: true },
  });
  const lastClosedEnd = needsLastClosedEnd(status, open)
    ? (await loadLastClosedEnds(fastify.prisma, [vehicleId])).get(vehicleId)
    : null;
  return resolveStatusSince(status, lastSeen, { open, lastClosedEnd });
}
