import type { FastifyInstance } from 'fastify';
import { computeVehicleStatus } from '../../../services/vehicleStatus.js';
import {
  currentDeviceOf,
  deviceIdentitySelect,
  withDeviceIdentity,
} from '../../devices/identity.js';
import { currentDriverOf, withCurrentDriver } from '../../drivers/currentDriver.js';
import { type CurrentDriver, getCurrentDrivers } from '../../drivers/currentDrivers.js';
import { matchesStatus, type StatusMatch } from '../../fleetStream/activeStates/index.js';
import { type EventAggregate, getEventAggregates } from '../eventAggregates.js';
import { type SortCandidate, type SortDir, sortCandidates, type VehicleListSort } from './sort.js';
import { loadPositions, loadStats } from './telemetry.js';
import type { FleetPage, VehicleWithRelations } from './types.js';

/**
 * The telemetry-ordered page. Status, last seen, speed, trips and distance
 * all live outside Postgres — in the latest positions, the day's stats and
 * the event aggregates — so ordering by them means bulk-loading the whole
 * candidate set, filtering and sorting in memory, and then paging. The same
 * bounded pattern the status filter always used; the default name order keeps
 * the cheap Postgres path.
 *
 * Bulk maps are returned alongside the page so the caller does not pay for a
 * second telemetry round trip over the same idents.
 */
export async function fetchSortedPage(
  fastify: FastifyInstance,
  where: Record<string, unknown>,
  options: {
    statusMatch?: StatusMatch;
    sort: VehicleListSort;
    dir: SortDir;
    offlineThresholdMs: number;
    page: number;
    limit: number;
    start: Date;
    endInclusive: Date;
    endExclusive: Date;
  }
): Promise<
  FleetPage & {
    eventAggregates: Map<string, EventAggregate>;
    /** Only for a driver order, which is the only sort that resolves them. */
    currentDrivers?: Map<string, CurrentDriver | null>;
  }
> {
  const {
    statusMatch,
    sort,
    dir,
    offlineThresholdMs,
    page,
    limit,
    start,
    endInclusive,
    endExclusive,
  } = options;

  const candidates: SortCandidate[] = await fastify.prisma.vehicle
    .findMany({
      where,
      select: {
        ...currentDeviceOf(deviceIdentitySelect.select),
        id: true,
        name: true,
        assetClass: true,
      },
      orderBy: { name: 'asc' },
    })
    .then((rows) => rows.map(withDeviceIdentity));

  const idents: string[] = [];
  const ids: string[] = [];
  for (const candidate of candidates) {
    ids.push(candidate.id);
    if (candidate.ident) idents.push(candidate.ident);
  }

  // Positions and aggregates decide the order, so they have to cover every
  // candidate. The day's stats only fill in the rows that get returned, so
  // they wait for the slice below rather than sweeping the fleet for nothing.
  // Who is driving is only loaded when it is what the order is by.
  const needsDrivers = sort === 'driver' || sort === 'driverSince';
  const [positionsByIdent, aggregates, currentDriverById] = await Promise.all([
    loadPositions(fastify, idents),
    getEventAggregates(fastify, ids, start, endExclusive),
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
  ordered = sortCandidates(ordered, sort, dir, {
    positionsByIdent,
    aggregatesById: aggregates,
    currentDriverById,
    offlineThresholdMs,
  });

  const total = ordered.length;
  const pageCandidates = ordered.slice((page - 1) * limit, page * limit);
  const pageIds = pageCandidates.map((candidate) => candidate.id);

  let vehicles: VehicleWithRelations[] = [];
  if (pageIds.length > 0) {
    const rows = await fastify.prisma.vehicle
      .findMany({
        where: { id: { in: pageIds } },
        include: {
          ...currentDeviceOf(deviceIdentitySelect.select),
          ...currentDriverOf({ id: true, name: true }),
          group: { select: { id: true, name: true } },
        },
      })
      .then((rows) => rows.map((row) => withCurrentDriver(withDeviceIdentity(row))));
    const byId = new Map(rows.map((row) => [row.id, row]));
    // `in` does not preserve order; the page does.
    vehicles = pageIds.flatMap((id) => {
      const row = byId.get(id);
      return row ? [row] : [];
    });
  }

  const vehicleIdentMap = new Map<string, string>();
  for (const candidate of pageCandidates) {
    if (candidate.ident) vehicleIdentMap.set(candidate.id, candidate.ident);
  }

  const pageIdents = [...vehicleIdentMap.values()];
  const statsByVehicle = await loadStats(fastify, pageIds, start, endInclusive);

  const pageIdentSet = new Set(pageIdents);
  const pageIdsSet = new Set(pageIds);
  return {
    vehicles,
    total,
    vehicleIdentMap,
    positionsByIdent: new Map([...positionsByIdent].filter(([ident]) => pageIdentSet.has(ident))),
    statsByVehicle,
    eventAggregates: new Map([...aggregates].filter(([id]) => pageIdsSet.has(id))),
    currentDrivers: currentDriverById
      ? new Map([...currentDriverById].filter(([id]) => pageIdsSet.has(id)))
      : undefined,
  };
}
