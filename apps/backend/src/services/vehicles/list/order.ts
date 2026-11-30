import type { FastifyInstance } from 'fastify';
import { computeVehicleStatus } from '../../../services/vehicleStatus.js';
import {
  currentDeviceOf,
  deviceIdentitySelect,
  withDeviceIdentity,
} from '../../devices/identity.js';
import { getCurrentDrivers } from '../../drivers/currentDrivers.js';
import { matchesStatus, type StatusMatch } from '../../fleetStream/activeStates/index.js';
import { getEventAggregates } from '../eventAggregates.js';
import { loadPositions } from './fetch.js';
import { type SortCandidate, type SortDir, sortCandidates, type VehicleListSort } from './sort.js';

interface OrderOptions {
  statusMatch?: StatusMatch;
  sort: VehicleListSort;
  dir: SortDir;
  offlineThresholdMs: number;
  start: Date;
  endExclusive: Date;
}

/**
 * Every id the fleet list would show under these filters, in its order, for
 * previous/next. It follows the list's own three paths: name order with no
 * status filter is Postgres alone; a status filter in ascending name order
 * keeps Postgres's order and drops the rows in another status; anything else
 * is the in-memory sort the telemetry-ordered page uses.
 */
export async function orderedVehicleIds(
  fastify: FastifyInstance,
  where: Record<string, unknown>,
  options: OrderOptions
): Promise<string[]> {
  const { statusMatch, sort, dir, offlineThresholdMs, start, endExclusive } = options;

  if (sort === 'name' && statusMatch === undefined) {
    const rows = await fastify.prisma.vehicle.findMany({
      where,
      select: { id: true },
      orderBy: [{ name: dir }, { id: 'asc' }],
    });
    return rows.map((row) => row.id);
  }

  const candidates: SortCandidate[] = await fastify.prisma.vehicle
    .findMany({
      where,
      select: {
        ...currentDeviceOf(deviceIdentitySelect.select),
        id: true,
        name: true,
        assetClass: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    })
    .then((rows) => rows.map(withDeviceIdentity));
  const idents = candidates.flatMap((candidate) => (candidate.ident ? [candidate.ident] : []));
  const ids = candidates.map((candidate) => candidate.id);
  const needsDrivers = sort === 'driver' || sort === 'driverSince';
  const [positionsByIdent, aggregatesById, currentDriverById] = await Promise.all([
    loadPositions(fastify, idents),
    sort === 'name' ? new Map() : getEventAggregates(fastify, ids, start, endExclusive),
    needsDrivers ? getCurrentDrivers(fastify.prisma, ids) : undefined,
  ]);

  let ordered = candidates;
  if (statusMatch !== undefined) {
    ordered = ordered.filter((candidate) => {
      const position = candidate.ident ? (positionsByIdent.get(candidate.ident) ?? null) : null;
      const status = computeVehicleStatus(position, {
        offlineThresholdMs,
        assetClass: candidate.assetClass,
      });
      return matchesStatus(statusMatch, status, candidate.id);
    });
  }
  if (sort !== 'name' || dir !== 'asc') {
    ordered = sortCandidates(ordered, sort, dir, {
      positionsByIdent,
      aggregatesById,
      currentDriverById,
      offlineThresholdMs,
    });
  }
  return ordered.map((candidate) => candidate.id);
}
