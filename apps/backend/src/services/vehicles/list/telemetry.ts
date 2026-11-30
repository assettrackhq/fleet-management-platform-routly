import type { FastifyInstance } from 'fastify';
import { IDENT_BATCH, inBatches, statsByVehicle } from '../../devices/windowedStats.js';
import { withFuelConsumed } from '../../fuel/consumption.js';
import type { LatestPosition, TelemetryStats } from './types.js';

/** Idents per telemetry round trip, the bound the candidate scan also uses. */
export const CANDIDATE_BATCH = IDENT_BATCH;

export const loadPositions = (fastify: FastifyInstance, idents: string[]) =>
  inBatches(idents, (batch) => fastify.telemetry.getLatestPositionsByIdentBulk(batch));

/** The page's stats by vehicle, from the tracker each had at the time, with litres burnt added from the refuel events. */
export async function loadStats(
  fastify: FastifyInstance,
  vehicleIds: string[],
  start: Date,
  endInclusive: Date
): Promise<Map<string, TelemetryStats>> {
  const measured = await statsByVehicle(
    fastify.prisma,
    fastify.telemetry,
    vehicleIds,
    start,
    endInclusive
  );
  return withFuelConsumed(fastify.prisma, measured, start, endInclusive);
}

export async function loadTelemetry(
  fastify: FastifyInstance,
  vehicleIdentMap: Map<string, string>,
  vehicleIds: string[],
  start: Date,
  endInclusive: Date
): Promise<{
  positionsByIdent: Map<string, LatestPosition>;
  statsByVehicle: Map<string, TelemetryStats>;
}> {
  const [positionsByIdent, statsByVehicle] = await Promise.all([
    loadPositions(fastify, [...vehicleIdentMap.values()]),
    loadStats(fastify, vehicleIds, start, endInclusive),
  ]);
  return { positionsByIdent, statsByVehicle };
}
