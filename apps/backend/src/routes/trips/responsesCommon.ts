import { z } from 'zod';
import { isoDateTime } from '../../lib/openapi/response.js';
import { sensorStatsResponseSchema } from '../../services/sensors/statistics/index.js';

// Building blocks shared by the trips response schemas. See responses.ts.

export const tripTypeSchema = z.enum(['UNCLASSIFIED', 'BUSINESS', 'PERSONAL', 'COMMUTE']);

const expenseTypeSchema = z.enum(['TOLL', 'PARKING', 'FUEL', 'MEAL', 'OTHER']);

export const placeNameSchema = z.looseObject({
  label: z.string(),
  source: z.enum(['geofence', 'address']),
  geofenceId: z.string().optional(),
});

export const tripVehicleSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  plateNumber: z.string().nullable().optional(),
});

export const tripDriverSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
});

export const tripExpenseSchema = z.looseObject({
  id: z.string(),
  tripId: z.string(),
  type: expenseTypeSchema,
  amount: z.number(),
  currency: z.string(),
  description: z.string().nullable().optional(),
  receiptUrl: z.string().nullable().optional(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const trackPointSchema = z.looseObject({
  timestamp: isoDateTime(),
  lat: z.number(),
  lon: z.number(),
  speed: z.number(),
  course: z.number().nullable().optional(),
});

/** The list rows and the detail carry the same statistics (#265, #269). */
export const tripSensorStatsSchema = sensorStatsResponseSchema.describe(
  'Present when `sensorStats` was asked for: each requested statistic over the trip, value and unit.'
);
