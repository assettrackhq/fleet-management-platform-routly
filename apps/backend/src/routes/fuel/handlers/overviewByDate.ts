import type { FastifyInstance, FastifyReply } from 'fastify';
import { fuelBucketsByVehicle } from '../../../services/devices/windowedStats.js';
import {
  buildFuelRow,
  computeTotals,
  stripAggregateRow,
} from '../../../services/fuel/aggregation.js';
import { FUEL_CACHE_TTL, MIN_FUEL_POINTS } from '../../../services/fuel/constants.js';
import { fuelBucketRows } from '../../../services/fuel/consumption.js';
import { getFuelEventCountsByBucket } from '../../../services/fuel/index.js';
import { mergeNormBuckets, type NormDay } from '../../../services/fuel/rateNorm.js';
import type { FuelQualityLabel } from '../../../services/fuel/types.js';

/**
 * The fleet's overview by day: level buckets for the units measured by
 * sensor, and the norm for the units on one (#114), added day by day.
 */
export async function handleDateGrouping(
  fastify: FastifyInstance,
  reply: FastifyReply,
  cacheKey: string,
  ctx: {
    from: string;
    to: string;
    groupBy: string;
    pricing: { pricePerLiter: number; currency: string };
    vehicles: Array<{ id: string; ident: string | null }>;
    /** The units measured by sensor: those on a norm are added from it instead. */
    measuredIds: string[];
    normDays: Map<string, NormDay>;
    hasUncalibrated: boolean;
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }
) {
  const {
    from,
    to,
    groupBy,
    pricing,
    vehicles,
    measuredIds,
    normDays,
    hasUncalibrated,
    pagination,
  } = ctx;
  const measured = await fuelBucketsByVehicle(
    fastify.prisma,
    fastify.telemetry,
    measuredIds,
    new Date(from),
    new Date(to),
    'day'
  );
  const bucketRows = mergeNormBuckets(
    await fuelBucketRows(
      fastify.prisma,
      measured.vehicles,
      measured.rows,
      new Date(from),
      new Date(to),
      (day) => fastify.telemetry.fuelBucketKey(day, 'day')
    ),
    normDays,
    'add'
  );
  const eventCountsByDate = await getFuelEventCountsByBucket(
    fastify.prisma,
    vehicles.map((v) => v.id),
    new Date(from),
    new Date(to),
    'day'
  );

  const rows = bucketRows.map((row) => {
    const key = row.bucket.slice(0, 10);
    const counts = eventCountsByDate.get(key) ?? { fill: 0, drain: 0, sudden: 0 };
    const quality: FuelQualityLabel =
      row.fuel_points > 0
        ? row.fuel_points < MIN_FUEL_POINTS || hasUncalibrated
          ? 'LIMITED'
          : 'GOOD'
        : 'NO_DATA';
    return buildFuelRow({
      groupKey: key,
      groupLabel: key,
      date: key,
      fuelConsumed: row.fuel_consumed ?? 0,
      distance: row.distance ?? 0,
      avgFuelLevel: row.avg_fuel ?? null,
      pricePerLiter: pricing.pricePerLiter,
      fillCount: counts.fill,
      drainCount: counts.drain,
      suddenDrainCount: counts.sudden,
      quality,
    });
  });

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
