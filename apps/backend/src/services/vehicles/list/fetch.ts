import type { FastifyInstance } from 'fastify';
import { computeVehicleStatus } from '../../../services/vehicleStatus.js';
import {
  currentDeviceOf,
  deviceIdentitySelect,
  withDeviceIdentity,
} from '../../devices/identity.js';
import { currentDriverOf, withCurrentDriver } from '../../drivers/currentDriver.js';
import { matchesStatus, type StatusMatch } from '../../fleetStream/activeStates/index.js';
import type { SortDir } from './sort.js';
import { CANDIDATE_BATCH, loadTelemetry } from './telemetry.js';
import type { FleetPage, VehicleWithRelations } from './types.js';

export { fetchSortedPage } from './fetchSorted.js';
// The ordering itself is pure and lives next door; re-exported so the
// callers and tests that already reach for it here still find it.
export * from './sort.js';
export { loadPositions } from './telemetry.js';

/**
 * The plain page: Postgres for the rows and the count side by side — the
 * count does not depend on the page, so it has no reason to wait for it —
 * then one telemetry round trip for the whole page.
 */
export async function fetchStandardPage(
  fastify: FastifyInstance,
  where: Record<string, unknown>,
  page: number,
  limit: number,
  dir: SortDir,
  start: Date,
  endInclusive: Date
): Promise<FleetPage> {
  const [vehicles, total] = await Promise.all([
    fastify.prisma.vehicle
      .findMany({
        where,
        include: {
          ...currentDeviceOf(deviceIdentitySelect.select),
          ...currentDriverOf({ id: true, name: true }),
          group: { select: { id: true, name: true } },
        },
        orderBy: [{ name: dir }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      })
      .then((rows) => rows.map((row) => withCurrentDriver(withDeviceIdentity(row)))),
    fastify.prisma.vehicle.count({ where }),
  ]);

  const vehicleIdentMap = new Map<string, string>();
  for (const vehicle of vehicles) {
    if (vehicle.ident) vehicleIdentMap.set(vehicle.id, vehicle.ident);
  }

  const { positionsByIdent, statsByVehicle } = await loadTelemetry(
    fastify,
    vehicleIdentMap,
    vehicles.map((vehicle) => vehicle.id),
    start,
    endInclusive
  );
  return { vehicles, total, vehicleIdentMap, positionsByIdent, statsByVehicle };
}

/**
 * The status-filtered page. Status is derived from live telemetry, so the
 * filter cannot run in Postgres — but the previous code bulk-fetched every
 * ident in one ClickHouse query and held every position in memory to return
 * one page. Scan the candidates in bounded batches instead: each
 * Postgres/ClickHouse round trips at most BATCH rows/idents, and only the
 * requested page's positions/stats stay in memory.
 */
export async function fetchStatusPage(
  fastify: FastifyInstance,
  where: Record<string, unknown>,
  statusMatch: StatusMatch,
  offlineThresholdMs: number,
  page: number,
  limit: number,
  start: Date,
  endInclusive: Date
): Promise<FleetPage> {
  const matched: Array<{ id: string; ident: string | null }> = [];
  let candidateOffset = 0;
  for (;;) {
    const batch = await fastify.prisma.vehicle
      .findMany({
        where,
        select: {
          ...currentDeviceOf(deviceIdentitySelect.select),
          id: true,
          name: true,
          assetClass: true,
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: candidateOffset,
        take: CANDIDATE_BATCH,
      })
      .then((rows) => rows.map(withDeviceIdentity));
    if (batch.length === 0) break;
    candidateOffset += batch.length;

    const batchIdents: string[] = [];
    for (const vehicle of batch) {
      if (vehicle.ident) batchIdents.push(vehicle.ident);
    }
    const batchPositions = await fastify.telemetry.getLatestPositionsByIdentBulk(batchIdents);

    for (const vehicle of batch) {
      const position = vehicle.ident ? (batchPositions.get(vehicle.ident) ?? null) : null;
      const computedStatus = computeVehicleStatus(position, {
        offlineThresholdMs,
        assetClass: vehicle.assetClass,
      });
      if (matchesStatus(statusMatch, computedStatus, vehicle.id)) {
        matched.push({ id: vehicle.id, ident: vehicle.ident });
      }
    }

    if (batch.length < CANDIDATE_BATCH) break;
  }

  const total = matched.length;
  const pageIds = matched.slice((page - 1) * limit, page * limit).map((vehicle) => vehicle.id);

  let vehicles: VehicleWithRelations[] = [];
  if (pageIds.length > 0) {
    vehicles = await fastify.prisma.vehicle
      .findMany({
        where: { id: { in: pageIds } },
        include: {
          ...currentDeviceOf(deviceIdentitySelect.select),
          ...currentDriverOf({ id: true, name: true }),
          group: { select: { id: true, name: true } },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      })
      .then((rows) => rows.map((row) => withCurrentDriver(withDeviceIdentity(row))));
  }

  const vehicleIdentMap = new Map<string, string>();
  for (const candidate of matched.slice((page - 1) * limit, page * limit)) {
    if (candidate.ident) vehicleIdentMap.set(candidate.id, candidate.ident);
  }

  const { positionsByIdent, statsByVehicle } = await loadTelemetry(
    fastify,
    vehicleIdentMap,
    vehicles.map((vehicle) => vehicle.id),
    start,
    endInclusive
  );
  return { vehicles, total, vehicleIdentMap, positionsByIdent, statsByVehicle };
}
