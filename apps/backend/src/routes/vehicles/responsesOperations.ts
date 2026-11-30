import { TelemetryProvider } from '@prisma/client';
import { VehicleResponseSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, listResponse, responseSchemas } from '../../lib/openapi/response.js';

// ---------------------------------------------------------------------------
// POST /v1/vehicles/:id/validate-sensors
// ---------------------------------------------------------------------------

const sensorValidationSchema = z.object({
  valid: z.boolean(),
  errors: z.array(z.string()),
  warnings: z.array(z.string()),
  readings: z
    .array(
      z.object({
        timestamp: z.string().nullable(),
        value: z.unknown(),
        raw: z.unknown().describe('What the message carries at the sensor parameter.'),
        converted: z
          .boolean()
          .describe('The raw value is a typed field a stored message holds already converted.'),
      })
    )
    .optional()
    .describe('What `sensor` reads from each message, newest first.'),
});

export const sensorValidationResponses = responseSchemas({ 200: sensorValidationSchema });

// ---------------------------------------------------------------------------
// link-device, unlink-device, status
// ---------------------------------------------------------------------------

const deviceResultSchema = z.object({
  message: z.string(),
  vehicle: VehicleResponseSchema,
});

export const deviceResultResponses = responseSchemas({ 200: deviceResultSchema });

// ---------------------------------------------------------------------------
// POST/DELETE /v1/vehicles/:id/driver
// ---------------------------------------------------------------------------

const driverAssignmentSchema = z.object({
  vehicleId: z.string(),
  vehicleName: z.string(),
  driver: z.object({
    id: z.string(),
    name: z.string(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
  }),
});

export const driverAssignmentResponses = responseSchemas({ 200: driverAssignmentSchema });

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

const deviceCommandSchema = z.object({
  id: z.string(),
  type: z.enum([
    'ENGINE_STOP',
    'ENGINE_RESUME',
    'OUTPUT_ON',
    'OUTPUT_OFF',
    'REQUEST_POSITION',
    'REBOOT',
    'CUSTOM',
  ]),
  // Prisma Json; nullable until proven otherwise by the runtime check.
  payload: z.record(z.string(), z.unknown()).nullable(),
  provider: z.enum(TelemetryProvider),
  status: z.enum(['PENDING', 'SENT', 'FAILED', 'EXECUTED', 'EXPIRED', 'CANCELLED']),
  providerRef: z.string().nullable(),
  error: z.string().nullable(),
  requestedById: z.string().nullable(),
  ttlSeconds: z.number().int().nullable(),
  expiresAt: isoDateTime().nullable(),
  response: z.unknown().nullable(),
  sentAt: isoDateTime().nullable(),
  executedAt: isoDateTime().nullable(),
  createdAt: isoDateTime(),
});

const commandCapabilitiesSchema = z.object({
  data: z.array(
    z.object({
      provider: z.enum(TelemetryProvider),
      supports: z.array(deviceCommandSchema.shape.type),
    })
  ),
  adminOnly: z.array(deviceCommandSchema.shape.type),
});

export const commandCapabilitiesResponses = responseSchemas({ 200: commandCapabilitiesSchema });

export const vehicleCommandsResponses = responseSchemas({
  200: listResponse(deviceCommandSchema),
});

export const sendCommandResponses = responseSchemas({ 202: deviceCommandSchema });

export const cancelCommandResponses = responseSchemas({ 200: deviceCommandSchema });

// ---------------------------------------------------------------------------
// Accumulators
// ---------------------------------------------------------------------------

const accumulatorsSchema = z.object({
  odometerKm: z.number(),
  engineHours: z.number(),
  odometerSource: z.enum(['device', 'gps']),
  updatedAt: isoDateTime().nullable(),
});

export const accumulatorsResponses = responseSchemas({ 200: accumulatorsSchema });

const calibrateResultSchema = z.object({
  odometerKm: z.number().optional(),
  engineHours: z.number().optional(),
});

export const calibrateResponses = responseSchemas({ 200: calibrateResultSchema });
