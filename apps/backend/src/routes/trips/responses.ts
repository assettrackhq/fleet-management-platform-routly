import { z } from 'zod';
import { responseSchemas } from '../../lib/openapi/response.js';
import { tripTypeSchema } from './responsesCommon.js';

export {
  tripDetailResponses,
  tripDriverOverrideResponses,
  tripExpenseCreateResponses,
  tripExpenseUpdateResponses,
  tripUpdateResponses,
} from './responsesDetail.js';
/**
 * Response schemas for the trips operations.
 *
 * No `@routly/shared` schema describes the wire shape here (the frontend's
 * `lib/api/trips.ts` types are the checklist instead), so every shape is
 * declared here as a loose object listing each field the frontend reads.
 */
export { tripListResponses, tripScoreResponses } from './responsesList.js';

// ---------------------------------------------------------------------------
// POST /v1/trips/bulk-classify
// ---------------------------------------------------------------------------

const bulkClassifyResultSchema = z.looseObject({
  updated: z.number(),
  tripType: tripTypeSchema,
});

export const bulkClassifyResponses = responseSchemas({
  200: bulkClassifyResultSchema,
});

// ---------------------------------------------------------------------------
// GET /v1/trips/summary
// ---------------------------------------------------------------------------

const tripTypeCountsSchema = z.looseObject({
  UNCLASSIFIED: z.number(),
  BUSINESS: z.number(),
  PERSONAL: z.number(),
  COMMUTE: z.number(),
});

const tripSummarySeriesRowSchema = z.looseObject({
  period: z.string(),
  totalTrips: z.number(),
  totalDistance: z.number(),
  totalDuration: z.number(),
  byType: tripTypeCountsSchema,
});

const tripSummarySchema = z.looseObject({
  totalTrips: z.number(),
  totalDistance: z.number(),
  totalDuration: z.number(),
  byType: tripTypeCountsSchema,
  series: z.array(tripSummarySeriesRowSchema),
});

export const tripSummaryResponses = responseSchemas({ 200: tripSummarySchema });

// ---------------------------------------------------------------------------
// POST /v1/trips/:id/geocode, POST /v1/trips/geocode-batch
// ---------------------------------------------------------------------------

const geocodeResultSchema = z.looseObject({
  success: z.boolean(),
  updated: z.boolean(),
  startAddress: z.string().optional(),
  endAddress: z.string().optional(),
});

export const tripGeocodeResponses = responseSchemas({
  200: geocodeResultSchema,
});

const geocodeBatchResultSchema = z.looseObject({
  success: z.boolean(),
  processed: z.number(),
  geocoded: z.number(),
  results: z.array(
    z.looseObject({
      id: z.string(),
      startAddress: z.string().optional(),
      endAddress: z.string().optional(),
    })
  ),
});

export const geocodeBatchResponses = responseSchemas({
  200: geocodeBatchResultSchema,
});
