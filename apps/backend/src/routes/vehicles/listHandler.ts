import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { getCurrentDrivers } from '../../services/drivers/currentDrivers.js';
import { getOfflineThresholdMinutes } from '../../services/settings.js';
import {
  createEmptyAggregate,
  getEventAggregates,
} from '../../services/vehicles/eventAggregates.js';
import {
  fetchSortedPage,
  fetchStandardPage,
  fetchStatusPage,
} from '../../services/vehicles/list/fetch.js';
import { toListRow } from '../../services/vehicles/list/mapper.js';
import { resolveListScope } from '../../services/vehicles/list/scope.js';
import { listSensorMetadata } from '../../services/vehicles/list/sensorMetadata.js';
import { FLEET_LIST_CACHE_PREFIX, FLEET_LIST_CACHE_TTL } from './cache.js';
import { getOfflineThresholdMs, resolveRange } from './helpers.js';
import { vehicleQuerySchema } from './schemas.js';

/** GET /v1/vehicles: one cached page of the fleet list. */
export async function handleListVehicles(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrganizationId(request);
  const query = vehicleQuerySchema.parse(request.query);
  const {
    page,
    limit,
    search,
    groupId,
    driverId,
    isActive,
    date,
    from,
    to,
    status,
    sort,
    dir,
    state,
  } = query;
  const { start, endExclusive, endInclusive } = resolveRange({ from, to, date });
  const offlineThresholdMinutes = await getOfflineThresholdMinutes(fastify, organizationId);
  const offlineThresholdMs = getOfflineThresholdMs(offlineThresholdMinutes);

  const { where, statusMatch, accessibleIds } = await resolveListScope(
    fastify,
    request,
    organizationId,
    {
      search,
      groupId,
      driverId,
      isActive,
      status,
      state,
    }
  );

  // The cache is keyed by everything that changes the answer, the caller's
  // accessible set included: a grant-restricted USER must never be served
  // an org-wide page.
  const scopeKey = accessibleIds === null ? 'all' : `ids:${[...accessibleIds].sort().join(',')}`;
  const cacheKey = [
    FLEET_LIST_CACHE_PREFIX,
    organizationId,
    `p${page}`,
    `l${limit}`,
    `s:${search ?? ''}`,
    `g:${groupId ?? ''}`,
    `d:${driverId ?? ''}`,
    `a:${isActive ?? ''}`,
    `st:${statusMatch ? [...statusMatch.statuses].sort().join(',') : ''}:state:${state?.join(',') ?? ''}`,
    start.toISOString().slice(0, 10),
    endInclusive.toISOString().slice(0, 10),
    `o${offlineThresholdMinutes}`,
    `sort:${sort}:${dir}`,
    scopeKey,
  ].join(':');

  const cached = await fastify.cache.get<{
    data: unknown[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(cacheKey);
  if (cached) {
    return reply.send(cached);
  }

  // Name order is the cheap Postgres path, and a status filter in name
  // order keeps its bounded batched scan. Anything else — a telemetry or
  // current-driver order, or a status filter read backwards — goes through
  // the bulk-sorted page, which brings its own aggregates and current
  // drivers so the caller does not pay for a second round over the same
  // rows.
  const useBulkSort = sort !== 'name' || (statusMatch !== undefined && dir !== 'asc');
  const sorted = useBulkSort
    ? await fetchSortedPage(fastify, where, {
        // The resolved match, not the raw `status`: a `state=` that
        // resolved to a system status lives here and nowhere else, so
        // passing `status` dropped the filter on every page not in name
        // order.
        statusMatch,
        sort,
        dir,
        offlineThresholdMs,
        page,
        limit,
        start,
        endInclusive,
        endExclusive,
      })
    : null;
  const statusPage =
    !useBulkSort && statusMatch !== undefined
      ? await fetchStatusPage(
          fastify,
          where,
          statusMatch,
          offlineThresholdMs,
          page,
          limit,
          start,
          endInclusive
        )
      : null;
  const { vehicles, total, vehicleIdentMap, positionsByIdent, statsByVehicle } =
    sorted ??
    statusPage ??
    (await fetchStandardPage(fastify, where, page, limit, dir, start, endInclusive));

  const eventAggregates =
    sorted?.eventAggregates ??
    (await getEventAggregates(
      fastify,
      vehicles.map((v) => v.id),
      start,
      endExclusive
    ));

  const currentDrivers =
    sorted?.currentDrivers ??
    (await getCurrentDrivers(
      fastify.prisma,
      vehicles.map((v) => v.id)
    ));
  const sensorMetadata = await listSensorMetadata(
    fastify,
    vehicles.map((vehicle) => vehicle.id)
  );
  const vehiclesWithPositions = vehicles.map((vehicle) => {
    const ident = vehicleIdentMap.get(vehicle.id);
    return {
      ...toListRow(
        vehicle,
        ident ? (positionsByIdent.get(ident) ?? null) : null,
        statsByVehicle.get(vehicle.id) ?? null,
        eventAggregates.get(vehicle.id) ?? createEmptyAggregate()
      ),
      currentDriver: currentDrivers.get(vehicle.id) ?? null,
      ...sensorMetadata.get(vehicle.id),
    };
  });

  const response = {
    data: vehiclesWithPositions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };

  await fastify.cache.set(cacheKey, response, FLEET_LIST_CACHE_TTL);

  return reply.send(response);
}
