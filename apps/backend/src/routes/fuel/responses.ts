import { z } from 'zod';
import { isoDateTime, paginatedResponse, responseSchemas } from '../../lib/openapi/response.js';

/**
 * Response schemas for the fuel operations.
 *
 * No `@routly/shared` schema describes the wire shape here (the frontend's
 * `lib/api/fuel.ts` types are the checklist instead), so every shape is
 * declared here as a loose object listing each field the frontend reads.
 */

const fuelQualityLabelSchema = z.enum(['GOOD', 'LIMITED', 'NO_DATA']);

const fuelOverviewRowSchema = z.looseObject({
  groupKey: z.string(),
  groupLabel: z.string(),
  vehicleId: z.string().optional(),
  driverId: z.string().nullable().optional(),
  groupId: z.string().nullable().optional(),
  date: z.string().optional(),
  fuelConsumed: z.number(),
  distance: z.number(),
  lPer100Km: z.number().nullable(),
  avgFuelLevel: z.number().nullable(),
  fuelCost: z.number().nullable(),
  fillCount: z.number(),
  drainCount: z.number(),
  suddenDrainCount: z.number(),
  quality: fuelQualityLabelSchema,
  consumptionMethod: z
    .enum(['sensor', 'rate'])
    .optional()
    .describe(
      'How fuelConsumed was worked out for a vehicle row: from the fuel level sensor, or by the rate norm in the fuel module of the unit (#114).'
    ),
});

// ---------------------------------------------------------------------------
// GET /v1/fuel/overview
// ---------------------------------------------------------------------------

/**
 * `totals`/`pricePerLiter`/`currency` are absent on the RBAC-denied empty
 * page, so they stay optional — otherwise the empty answer fails its own
 * check.
 */
const fuelOverviewSchema = z.looseObject({
  from: z.string(),
  to: z.string(),
  groupBy: z.string(),
  pricePerLiter: z.number().optional(),
  currency: z.string().optional(),
  totals: fuelOverviewRowSchema.optional(),
  rows: z.array(fuelOverviewRowSchema),
  pagination: z.looseObject({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
  }),
});

export const fuelOverviewResponses = responseSchemas({ 200: fuelOverviewSchema });

// ---------------------------------------------------------------------------
// GET /v1/fuel/events
// ---------------------------------------------------------------------------

const fuelEventRowSchema = z.looseObject({
  id: z.string(),
  type: z.string(),
  timestamp: isoDateTime(),
  vehicleId: z.string(),
  vehicleName: z.string(),
  driverName: z.string().nullable().optional(),
  lat: z.number().nullable().optional(),
  lon: z.number().nullable().optional(),
  volume: z.number().nullable().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

export const fuelEventsResponses = responseSchemas({
  200: paginatedResponse(fuelEventRowSchema),
});

// ---------------------------------------------------------------------------
// GET /v1/fuel/timeseries
// ---------------------------------------------------------------------------

const fuelTimeseriesPointSchema = z.looseObject({
  bucket: z.string(),
  fuelConsumed: z.number(),
  distance: z.number(),
  lPer100Km: z.number().nullable(),
  avgFuelLevel: z.number().nullable(),
  fuelCost: z.number().nullable(),
  fillCount: z.number(),
  drainCount: z.number(),
  suddenDrainCount: z.number(),
});

/** Pricing is absent on the empty (denied / no-ident) variants. */
const fuelTimeseriesSchema = z.looseObject({
  vehicleId: z.string(),
  vehicleName: z.string(),
  bucket: z.string(),
  from: z.string(),
  to: z.string(),
  pricePerLiter: z.number().optional(),
  currency: z.string().optional(),
  rows: z.array(fuelTimeseriesPointSchema),
});

export const fuelTimeseriesResponses = responseSchemas({ 200: fuelTimeseriesSchema });

// ---------------------------------------------------------------------------
// GET /v1/fuel/quality
// ---------------------------------------------------------------------------

const fuelQualitySchema = z.looseObject({
  from: z.string(),
  to: z.string(),
  rows: z.array(
    z.looseObject({
      vehicleId: z.string(),
      vehicleName: z.string(),
      quality: fuelQualityLabelSchema,
      fuelPoints: z.number(),
    })
  ),
});

export const fuelQualityResponses = responseSchemas({ 200: fuelQualitySchema });
