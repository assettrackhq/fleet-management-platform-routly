import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../../lib/openapi/response.js';

/**
 * Wire shapes for `/v1/analytics/driving/*`: the envelope each route answers
 * with (the queries they parse are in `query.ts`, re-exported here). The
 * response schemas are also the OpenAPI contract — `pnpm contract` reads them
 * from here.
 */

export {
  type DrivingQuery,
  drivingQuerySchema,
  summaryQuerySchema,
  violationsQuerySchema,
} from './query.js';

const levelSchema = z.enum(['excellent', 'good', 'average', 'poor']);
const severitySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

const criterionCellSchema = z.looseObject({
  count: z.number(),
  amount: z.number(),
  cost: z.number(),
});

const summaryRowSchema = z.looseObject({
  id: z.string(),
  name: z.string().nullable(),
  extra: z.record(z.string(), z.unknown()),
  trips: z.number(),
  distanceKm: z.number(),
  durationSec: z.number(),
  violations: z.number(),
  score: z.number().nullable(),
  level: levelSchema.nullable(),
  criteria: z.record(z.string(), criterionCellSchema),
  cost: z.number(),
  rate: z.number(),
  per100: z.looseObject({ trips: z.number(), cost: z.number(), violations: z.number() }),
});

const filtersSchema = z.looseObject({
  from: z.string(),
  to: z.string(),
  vehicleIds: z.array(z.string()).optional(),
  driverIds: z.array(z.string()).optional(),
  criteria: z.array(z.string()),
  tiers: z.array(z.number()).optional(),
  minValue: z.number().optional(),
  metric: z.enum(['distance', 'duration']),
});

const summaryResponseSchema = z.looseObject({
  rows: z.array(summaryRowSchema),
  fleet: z.looseObject({
    trips: z.number(),
    distanceKm: z.number(),
    durationSec: z.number(),
    avgScore: z.number().nullable(),
    avgScoreViolators: z.number().nullable(),
    violations: z.number(),
    violationsPer100km: z.number(),
    costPer100km: z.number(),
  }),
  trend: z.looseObject({
    first: z.number().nullable(),
    second: z.number().nullable(),
    changePct: z.number().nullable(),
  }),
  criteria: z.array(
    z.looseObject({
      slug: z.string(),
      name: z.string(),
      criterion: z.string(),
      colorIndex: z.number(),
      // The cost share rides along, so the UI draws the
      // top-5 + "other" impact donut without re-summing rows.
      share: z.number(),
    })
  ),
  filters: filtersSchema,
});

const dailyResponseSchema = z.looseObject({
  days: z.array(
    z.looseObject({
      date: z.string(),
      distanceKm: z.number(),
      score: z.number().nullable(),
      lost: z.record(z.string(), z.number()),
    })
  ),
  filters: filtersSchema,
});

const violationRowSchema = z.looseObject({
  id: z.string(),
  dateTime: isoDateTime(),
  vehicle: z.looseObject({ id: z.string(), name: z.string().nullable() }),
  driver: z.looseObject({ id: z.string(), name: z.string().nullable() }).nullable(),
  criterion: z.looseObject({ slug: z.string(), name: z.string() }),
  value: z.number(),
  severity: severitySchema,
  tier: z.number(),
  // Cost inputs for the table columns: weight as recorded, cost in the
  // profile metric, plus the raw duration/distance/end the value came from.
  weight: z.number(),
  cost: z.number(),
  durationSec: z.number(),
  distanceKm: z.number(),
  endTime: isoDateTime().nullable(),
  // No reverse-geocoding in this stack: always null, and the UI renders the
  // "place unknown" degradation rather than a blank.
  place: z.string().nullable(),
  // Interval end for the A → B markers on the map; null for points and for
  // rows written before coordinates were stored.
  to: z.looseObject({ lat: z.number(), lon: z.number() }).nullable(),
  // Interval start, same nullability contract as `to`.
  from: z.looseObject({ lat: z.number(), lon: z.number() }).nullable(),
  // The activity this violation is (the same as `id`, named for what it is),
  // and the logbook trip it began in — null when no recorded trip covers it.
  // Together they open the replay at the violation's moment.
  activityId: z.string(),
  tripId: z.string().nullable(),
});

const violationsResponseSchema = z.looseObject({
  rows: z.array(violationRowSchema),
  page: z.looseObject({ limit: z.number(), nextCursor: z.string().nullable() }),
  filters: filtersSchema,
});

const mapResponseSchema = z.looseObject({
  pins: z.array(
    z.looseObject({ lat: z.number(), lon: z.number(), count: z.number(), severity: severitySchema })
  ),
  total: z.number(),
  filters: filtersSchema,
});

export const summaryResponses = responseSchemas({ 200: summaryResponseSchema });
export const dailyResponses = responseSchemas({ 200: dailyResponseSchema });
export const violationsResponses = responseSchemas({ 200: violationsResponseSchema });
export const mapResponses = responseSchemas({ 200: mapResponseSchema });

export type DrivingFilters = z.infer<typeof filtersSchema>;
