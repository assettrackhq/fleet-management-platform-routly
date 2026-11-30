import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { canAccessVehicle } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { fuelBucketsByVehicle } from '../../../services/devices/windowedStats.js';
import { FUEL_CACHE_TTL } from '../../../services/fuel/constants.js';
import { fuelBucketRows } from '../../../services/fuel/consumption.js';
import {
  getFuelEventCountsByBucket,
  queryNormUsage,
  rateNormProfiles,
} from '../../../services/fuel/index.js';
import { mergeNormBuckets, normByDay } from '../../../services/fuel/rateNorm.js';
import type { FuelTimeseriesPoint } from '../../../services/fuel/types.js';
import { cacheWindow, computeLPer100Km, round } from '../../../services/fuel/utils.js';
import { fuelTimeseriesVehicle } from '../../../services/fuel/vehicles.js';
import { getFuelPricingSettings } from '../../../services/settings.js';
import { parseQuery } from '../../events/helpers.js';
import { fuelTimeseriesQuerySchema } from '../schemas.js';

export async function timeseriesHandler(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = parseQuery(fuelTimeseriesQuerySchema, request.query);
  const { vehicleId, from, to, bucket = 'day' } = query;
  const organizationId = requireOrganizationId(request);
  const cacheKey = `fuel:timeseries:${organizationId}:${vehicleId}:${cacheWindow(from)}:${cacheWindow(to)}:${bucket}`;

  // RBAC: a grant-restricted USER cannot read a non-accessible vehicle's series.
  if (!(await canAccessVehicle(fastify, request, vehicleId))) {
    return reply.send({ vehicleId, vehicleName: 'Vehicle', bucket, from, to, rows: [] });
  }

  const cached = await fastify.cache.get<Record<string, unknown>>(cacheKey);
  if (cached) return reply.send(cached);

  const vehicle = await fuelTimeseriesVehicle(fastify.prisma, vehicleId, organizationId);

  if (!vehicle) {
    const response = {
      vehicleId,
      vehicleName: 'Vehicle',
      bucket,
      from,
      to,
      rows: [],
    };
    await fastify.cache.set(cacheKey, response, FUEL_CACHE_TTL);
    return reply.send(response);
  }

  const pricing = await getFuelPricingSettings(fastify, organizationId);
  const series = await fuelBucketsByVehicle(
    fastify.prisma,
    fastify.telemetry,
    [vehicle.id],
    new Date(from),
    new Date(to),
    bucket
  );
  const measured = await fuelBucketRows(
    fastify.prisma,
    series.vehicles,
    series.rows,
    new Date(from),
    new Date(to),
    (day) => fastify.telemetry.fuelBucketKey(day, bucket)
  );
  // A unit on a rate norm (#114) charts the norm; its level average stays.
  const norm = (await rateNormProfiles(fastify, [vehicle])).get(vehicle.id);
  const buckets = norm
    ? mergeNormBuckets(
        measured,
        normByDay(
          norm,
          (await queryNormUsage(fastify.prisma, [vehicle.id], new Date(from), new Date(to))).get(
            vehicle.id
          )
        ),
        'replace',
        (day) => fastify.telemetry.fuelBucketKey(day, bucket)
      )
    : measured;
  const eventCounts = await getFuelEventCountsByBucket(
    fastify.prisma,
    [vehicle.id],
    new Date(from),
    new Date(to),
    bucket
  );

  const rows: FuelTimeseriesPoint[] = buckets.map((row) => {
    const key = row.bucket.slice(0, 10);
    const counts = eventCounts.get(key) ?? { fill: 0, drain: 0, sudden: 0 };
    const lPer100Km = computeLPer100Km(row.fuel_consumed ?? 0, row.distance ?? 0);
    const fuelCost =
      pricing.pricePerLiter > 0 ? round((row.fuel_consumed ?? 0) * pricing.pricePerLiter, 2) : null;

    return {
      bucket: key,
      fuelConsumed: round(row.fuel_consumed ?? 0, 2),
      distance: round(row.distance ?? 0, 2),
      lPer100Km,
      avgFuelLevel: row.avg_fuel ? round(row.avg_fuel, 1) : null,
      fuelCost,
      fillCount: counts.fill,
      drainCount: counts.drain,
      suddenDrainCount: counts.sudden,
    };
  });

  const response = {
    vehicleId,
    vehicleName: vehicle.name,
    bucket,
    from,
    to,
    pricePerLiter: pricing.pricePerLiter,
    currency: pricing.currency,
    rows,
  };
  await fastify.cache.set(cacheKey, response, FUEL_CACHE_TTL);
  return reply.send(response);
}
