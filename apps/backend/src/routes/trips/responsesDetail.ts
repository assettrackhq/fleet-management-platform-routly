import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';
import {
  placeNameSchema,
  trackPointSchema,
  tripDriverSchema,
  tripExpenseSchema,
  tripSensorStatsSchema,
  tripTypeSchema,
  tripVehicleSchema,
} from './responsesCommon.js';

// ---------------------------------------------------------------------------
// GET /v1/trips/:id
// ---------------------------------------------------------------------------

const tripDetailSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  driverId: z.string().nullable().optional(),
  startTime: isoDateTime(),
  endTime: isoDateTime(),
  distance: z.number(),
  duration: z.number(),
  maxSpeed: z.number(),
  avgSpeed: z.number(),
  startLat: z.number().nullable().optional(),
  startLon: z.number().nullable().optional(),
  endLat: z.number().nullable().optional(),
  endLon: z.number().nullable().optional(),
  startAddress: z.string().nullable().optional(),
  endAddress: z.string().nullable().optional(),
  startPlace: placeNameSchema.nullable().optional(),
  endPlace: placeNameSchema.nullable().optional(),
  tripType: tripTypeSchema,
  tripCategory: z.string().nullable().optional(),
  tags: z.array(z.string()),
  customerId: z.string().nullable().optional(),
  projectId: z.string().nullable().optional(),
  mileageRate: z.number().nullable().optional(),
  vehicle: tripVehicleSchema.nullable().optional(),
  driver: tripDriverSchema.nullable().optional(),
  expenses: z.array(tripExpenseSchema),
  track: z.array(trackPointSchema),
  totalExpenses: z.number(),
  reimbursement: z.number().nullable().optional(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
  sensorStats: tripSensorStatsSchema,
});

export const tripDetailResponses = responseSchemas({ 200: tripDetailSchema });

// ---------------------------------------------------------------------------
// PATCH /v1/trips/:id, PATCH /v1/trips/:id/driver
// ---------------------------------------------------------------------------

/** The raw Prisma row the update returns, plus its `Vehicle` include. */
const tripRowSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  startTime: isoDateTime(),
  endTime: isoDateTime(),
  distance: z.number(),
  duration: z.number(),
  maxSpeed: z.number(),
  avgSpeed: z.number(),
  fuelUsed: z.number().nullable().optional(),
  fuelEconomy: z.number().nullable().optional(),
  startLat: z.number().nullable().optional(),
  startLon: z.number().nullable().optional(),
  startAddress: z.string().nullable().optional(),
  endLat: z.number().nullable().optional(),
  endLon: z.number().nullable().optional(),
  endAddress: z.string().nullable().optional(),
  driverId: z.string().nullable().optional(),
  tags: z.array(z.string()),
  purpose: z.string().nullable().optional(),
  autoClassified: z.boolean().optional(),
  customerId: z.string().nullable().optional(),
  mileageRate: z.number().nullable().optional(),
  projectId: z.string().nullable().optional(),
  tripCategory: z.string().nullable().optional(),
  tripType: tripTypeSchema,
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
  Vehicle: tripVehicleSchema.optional(),
});

export const tripUpdateResponses = responseSchemas({ 200: tripRowSchema });

const tripDriverOverrideSchema = tripRowSchema.extend({
  driver: tripDriverSchema.nullable().optional(),
});

export const tripDriverOverrideResponses = responseSchemas({
  200: tripDriverOverrideSchema,
});

// ---------------------------------------------------------------------------
// Trip expenses: POST, PATCH, DELETE
// ---------------------------------------------------------------------------

export const tripExpenseCreateResponses = responseSchemas({
  201: tripExpenseSchema,
});

export const tripExpenseUpdateResponses = responseSchemas({
  200: tripExpenseSchema,
});
