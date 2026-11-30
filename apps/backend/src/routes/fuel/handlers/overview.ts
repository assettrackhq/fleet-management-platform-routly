import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { statsByVehicle } from '../../../services/devices/windowedStats.js';
import { withDriverIn } from '../../../services/drivers/currentDriver.js';
import {
  aggregateRows,
  computeTotals,
  stripAggregateRow,
} from '../../../services/fuel/aggregation.js';
import { FUEL_CACHE_TTL } from '../../../services/fuel/constants.js';
import { withFuelConsumed } from '../../../services/fuel/consumption.js';
import {
  getFuelEventCounts,
  getTripDistanceByVehicle,
  queryNormUsage,
  rateNormProfiles,
} from '../../../services/fuel/index.js';
import { fleetNormDays, withRateNorm } from '../../../services/fuel/normRows.js';
import { cacheWindow, hasFuelCalibration } from '../../../services/fuel/utils.js';
import { fuelOverviewVehicles } from '../../../services/fuel/vehicles.js';
import { getFuelPricingSettings } from '../../../services/settings.js';
import { parseQuery } from '../../events/helpers.js';
import { fuelOverviewQuerySchema } from '../schemas.js';
import { handleDateGrouping } from './overviewByDate.js';
import { buildVehicleRows } from './overviewRows.js';

export async function overviewHandler(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = parseQuery(fuelOverviewQuerySchema, request.query);
  const { from, to, groupBy = 'vehicle', vehicleId, groupId, driverId, page, limit } = query;
  const organizationId = requireOrganizationId(request);

  // RBAC: scope the vehicle set; restricted USERs requesting a non-accessible
  // vehicle get an empty result.
  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (vehicleId && accessibleIds !== null && !accessibleIds.includes(vehicleId)) {
    return reply.send({
      from,
      to,
      groupBy,
      rows: [],
      pagination: { page, limit, total: 0, totalPages: 0 },
    });
  }
  const scopeKey = accessibleIds === null ? 'all' : `ids:${[...accessibleIds].sort().join(',')}`;
  const cacheKey = `fuel:overview:${organizationId}:${cacheWindow(from)}:${cacheWindow(to)}:${groupBy}:${vehicleId ?? 'all'}:${groupId ?? 'all'}:${driverId ?? 'all'}:${scopeKey}:p${page}:l${limit}`;

  const cached = await fastify.cache.get<Record<string, unknown>>(cacheKey);
  if (cached) return reply.send(cached);

  const where: Prisma.VehicleWhereInput = { organizationId, archivedAt: null };
  if (vehicleId) where.id = vehicleId;
  if (groupId) where.groupId = groupId;
  if (driverId) Object.assign(where, withDriverIn([driverId]));
  if (accessibleIds !== null) {
    where.id = vehicleId ? vehicleId : { in: accessibleIds };
  }

  // F013: page the vehicle set (the cost driver) so Postgres, ClickHouse
  // and the response body are bounded by `limit`, not fleet size. Totals
  // stay server-side but cover the returned page; `pagination.total` tells
  // clients how many vehicles matched.
  const [total, vehicles] = await fuelOverviewVehicles(fastify.prisma, where, page, limit);

  const pagination = { page, limit, total, totalPages: Math.ceil(total / limit) };

  const driverLabelMap = new Map<string, string>();
  const groupLabelMap = new Map<string, string>();
  for (const v of vehicles) {
    if (v.driverId && v.driver?.name) driverLabelMap.set(v.driverId, v.driver.name);
    if (v.groupId && v.group?.name) groupLabelMap.set(v.groupId, v.group.name);
  }

  const vehicleIds = vehicles.map((v) => v.id);
  const statsOfVehicle = await withFuelConsumed(
    fastify.prisma,
    await statsByVehicle(
      fastify.prisma,
      fastify.telemetry,
      vehicleIds,
      new Date(from),
      new Date(to)
    ),
    new Date(from),
    new Date(to)
  );
  const [{ countsByVehicle }, tripDistanceByVehicle] = await Promise.all([
    getFuelEventCounts(fastify.prisma, vehicleIds, new Date(from), new Date(to)),
    getTripDistanceByVehicle(fastify.prisma, vehicleIds, new Date(from), new Date(to)),
  ]);
  const pricing = await getFuelPricingSettings(fastify, organizationId);
  // Units whose fuel module counts consumption by rate norm (#114).
  const norms = await rateNormProfiles(fastify, vehicles);
  const usage = await queryNormUsage(
    fastify.prisma,
    [...norms.keys()],
    new Date(from),
    new Date(to)
  );
  const hasUncalibrated = vehicles.some((v) => {
    const stats = statsOfVehicle.get(v.id);
    return (stats?.fuel_points ?? 0) > 0 && !hasFuelCalibration(v);
  });

  if (groupBy === 'date') {
    return handleDateGrouping(fastify, reply, cacheKey, {
      from,
      to,
      groupBy,
      pricing,
      vehicles,
      // Norm units are added from their norm, not measured twice.
      measuredIds: vehicles.filter((v) => !norms.has(v.id)).map((v) => v.id),
      normDays: fleetNormDays(norms, usage),
      hasUncalibrated,
      pagination,
    });
  }

  const rowsByVehicle = withRateNorm(
    buildVehicleRows(
      vehicles,
      statsOfVehicle,
      countsByVehicle,
      pricing.pricePerLiter,
      tripDistanceByVehicle
    ),
    norms,
    usage,
    pricing.pricePerLiter
  );
  const rows = aggregateRows(
    rowsByVehicle,
    groupBy,
    driverLabelMap,
    groupLabelMap,
    pricing.pricePerLiter
  );
  const totals = computeTotals(rows, pricing.pricePerLiter);

  const response = {
    from,
    to,
    groupBy,
    pricePerLiter: pricing.pricePerLiter,
    currency: pricing.currency,
    totals: stripAggregateRow(totals),
    rows,
    pagination,
  };
  await fastify.cache.set(cacheKey, response, FUEL_CACHE_TTL);
  return reply.send(response);
}
