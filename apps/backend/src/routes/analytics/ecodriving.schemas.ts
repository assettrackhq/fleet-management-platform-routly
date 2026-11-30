import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';

export const ecoQuerySchema = z.object({
  from: z
    .string()
    .describe(
      'Start of the period, inclusive: ISO 8601 date or datetime (UTC). Matches trip end time.'
    ),
  to: z
    .string()
    .describe(
      'End of the period, inclusive: ISO 8601 date or datetime (UTC). Matches trip end time.'
    ),
  vehicleId: z
    .string()
    .optional()
    .describe('Only this vehicle (ID). Ignored when `vehicleIds` is set.'),
  vehicleIds: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').filter(Boolean) : undefined))
    .describe('Only these vehicles: comma-separated vehicle IDs.'),
  driverIds: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').filter(Boolean) : undefined))
    .describe('Only these drivers: comma-separated driver IDs.'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe('Most trips returned, 1-1000. Default 200. Used by the trips route only.'),
});

export type EcoQuery = z.infer<typeof ecoQuerySchema>;

/**
 * Response schemas, listed against `apps/frontend/src/lib/api/ecodriving.ts`.
 *
 * The per-trip `breakdown` is the stored `EcoBreakdown` JSON: five component
 * sub-scores plus the raw metrics that produced them. The frontend's `TripEcoRow`
 * type omits it (the trend chart only reads `ecoScore`), but the payload always
 * carries it, so it is documented here as optional rather than dropped.
 */
const severitySchema = z.enum(['Green', 'Yellow', 'Red']);

const ecoComponentsSchema = z.looseObject({
  fuel: z.number().nullable(),
  idling: z.number().nullable(),
  harsh: z.number().nullable(),
  speeding: z.number().nullable(),
  rpm: z.number().nullable(),
});

const ecoTotalsSchema = z.looseObject({
  distanceKm: z.number(),
  durationSec: z.number(),
  idleSec: z.number(),
  harshAccelCount: z.number(),
  harshBrakeCount: z.number(),
  harshCornerCount: z.number(),
  fuelConsumedLiters: z.number().nullable(),
  fuelDistanceKm: z.number().nullable(),
});

const ecoSummaryFields = {
  tripCount: z.number(),
  avgEcoScore: z.number().nullable(),
  level: severitySchema.nullable(),
  components: ecoComponentsSchema,
  totals: ecoTotalsSchema,
};

const componentScoreSchema = z.looseObject({
  score: z.number(),
  weight: z.number(),
  weighted: z.number(),
});

const ecoBreakdownSchema = z.looseObject({
  fuel: componentScoreSchema,
  idling: componentScoreSchema,
  harsh: componentScoreSchema,
  speeding: componentScoreSchema,
  rpm: componentScoreSchema.nullable(),
  rpmIncluded: z.boolean().optional(),
  metrics: z.record(z.string(), z.unknown()).optional(),
});

const tripEcoRowSchema = z.looseObject({
  tripId: z.string(),
  vehicleId: z.string(),
  vehicleName: z.string().nullable(),
  driverId: z.string().nullable(),
  startTime: isoDateTime(),
  endTime: isoDateTime(),
  ecoScore: z.number(),
  level: severitySchema,
  breakdown: ecoBreakdownSchema.optional(),
});

const driverEcoSummarySchema = z.looseObject({
  ...ecoSummaryFields,
  driverId: z.string().nullable(),
  driverName: z.string().nullable(),
});

const vehicleEcoSummarySchema = z.looseObject({
  ...ecoSummaryFields,
  vehicleId: z.string(),
  vehicleName: z.string().nullable(),
  plateNumber: z.string().nullable(),
});

const fleetEcoSummarySchema = z.looseObject({
  ...ecoSummaryFields,
  bestVehicleId: z.string().nullable(),
  worstVehicleId: z.string().nullable(),
});

function ecoEnvelope<T extends z.ZodType>(key: string, item: T) {
  return z.looseObject({
    from: z.string(),
    to: z.string(),
    [key]: item,
  });
}

export const tripsResponses = responseSchemas({
  200: ecoEnvelope('trips', z.array(tripEcoRowSchema)),
});
export const vehiclesResponses = responseSchemas({
  200: ecoEnvelope('vehicles', z.array(vehicleEcoSummarySchema)),
});
export const driversResponses = responseSchemas({
  200: ecoEnvelope('drivers', z.array(driverEcoSummarySchema)),
});
export const fleetResponses = responseSchemas({ 200: ecoEnvelope('fleet', fleetEcoSummarySchema) });
