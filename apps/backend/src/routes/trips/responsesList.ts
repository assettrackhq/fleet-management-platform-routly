import { z } from 'zod';
import { cursorResponse, isoDateTime, responseSchemas } from '../../lib/openapi/response.js';
import {
  tripDriverSchema,
  tripSensorStatsSchema,
  tripTypeSchema,
  tripVehicleSchema,
} from './responsesCommon.js';

// ---------------------------------------------------------------------------
// GET /v1/trips
// ---------------------------------------------------------------------------

const tripListItemSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  vehicleName: z.string().optional().nullable(),
  vehiclePlateNumber: z.string().optional().nullable(),
  vehicle: tripVehicleSchema.nullable().optional(),
  driverId: z.string().nullable().optional(),
  driverName: z.string().optional().nullable(),
  driver: tripDriverSchema.nullable().optional(),
  startTime: isoDateTime(),
  endTime: isoDateTime(),
  distance: z.number(),
  duration: z.number(),
  maxSpeed: z.number(),
  avgSpeed: z.number(),
  /** Litres burnt; null without a fuel sensor or enough readings. */
  fuelUsed: z.number().nullable(),
  startAddress: z.string().nullable().optional(),
  endAddress: z.string().nullable().optional(),
  tripType: tripTypeSchema,
  tripCategory: z.string().nullable().optional(),
  tags: z.array(z.string()),
  expenseCount: z.number(),
  /** Non-deleted record notes on the trip. */
  notesCount: z.number(),
  createdAt: isoDateTime(),
  /**
   * Per-trip Driving Score, same formula with D being the trip's own
   * mileage. Present only when requested (`?withDrivingScore=true`): scoring
   * a page costs extra queries, and most list consumers never look at it.
   */
  drivingScore: z
    .looseObject({
      violations: z.number(),
      cost: z.number(),
      score: z.number().nullable(),
      level: z.enum(['excellent', 'good', 'average', 'poor']).nullable(),
    })
    .nullable()
    .optional(),
  sensorStats: tripSensorStatsSchema,
});

const tripScoreSchema = z.looseObject({
  tripId: z.string(),
  vehicleId: z.string(),
  driverId: z.string().nullable(),
  distanceKm: z.number(),
  durationSec: z.number(),
  violations: z.number(),
  cost: z.number(),
  score: z.number().nullable(),
  level: z.enum(['excellent', 'good', 'average', 'poor']).nullable(),
  criteria: z.record(
    z.string(),
    z.looseObject({ count: z.number(), amount: z.number(), cost: z.number() })
  ),
});

export const tripScoreResponses = responseSchemas({ 200: tripScoreSchema });

export const tripListResponses = responseSchemas({
  200: cursorResponse(tripListItemSchema),
});
