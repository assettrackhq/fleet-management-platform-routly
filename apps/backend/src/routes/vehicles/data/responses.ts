import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../../lib/openapi/response.js';

/**
 * Response shapes for the vehicle data routes (see `lib/openapi/response.ts`).
 * The SDK types generated from these are what the frontend reads.
 */

const sensorValue = z.union([z.number(), z.boolean(), z.string(), z.null()]);

const namedSensorSchema = z.looseObject({
  key: z.string().describe('Channel key (`fuelLevel`) or the sensor mapping name (`doorFront`).'),
  kind: z
    .enum(['channel', 'mapped'])
    .describe('`channel`: a normalised telemetry column. `mapped`: defined in the sensor mapping.'),
  value: sensorValue,
  unit: z.string().nullable(),
  updatedAt: isoDateTime()
    .nullable()
    .describe('Time of the newest message that carried this sensor; null when none recently.'),
  source: z
    .string()
    .nullable()
    .describe('Raw parameter the value is read from; null for an expression over other sensors.'),
});

const rawSchema = z.looseObject({
  timestamp: isoDateTime(),
  columns: z
    .record(z.string(), z.number())
    .describe('The typed telemetry columns of the last message, by column name.'),
  params: z
    .record(z.string(), z.number())
    .describe('Every other numeric parameter the device sent, by its own name.'),
});

const vehicleStateSchema = z.looseObject({
  vehicleId: z.string(),
  assetClass: z.enum(['POWERED', 'UNPOWERED']),
  status: z.enum(['moving', 'parked', 'idle', 'offline']),
  statusSince: isoDateTime().nullable(),
  lastSeen: isoDateTime().nullable(),
  position: z
    .looseObject({
      lat: z.number(),
      lon: z.number(),
      course: z.number(),
      speed: z.number(),
      altitude: z.number(),
      satellites: z.number(),
    })
    .nullable(),
  place: z
    .looseObject({
      label: z.string(),
      source: z.enum(['geofence', 'address']),
      geofenceId: z.string().optional(),
    })
    .nullable(),
  sensors: z.array(namedSensorSchema),
  raw: rawSchema
    .nullable()
    .optional()
    .describe('MANAGER and above only, absent for other roles; null when nothing was received.'),
});

export const vehicleStateResponses = responseSchemas({ 200: vehicleStateSchema });

const messageRowSchema = z.looseObject({
  timestamp: isoDateTime(),
  lat: z.number(),
  lon: z.number(),
  speed: z.number(),
  course: z.number(),
  ignition: z.boolean().nullable().describe('Null for unpowered assets, which have no engine.'),
  satellites: z.number(),
  params: z
    .record(z.string(), z.number().nullable())
    .describe('The requested raw parameters; null where this message did not carry one.'),
});

export const vehicleMessagesResponses = responseSchemas({
  200: z.looseObject({
    vehicleId: z.string(),
    from: isoDateTime(),
    to: isoDateTime(),
    params: z.array(z.string()),
    rows: z.array(messageRowSchema),
    page: z.looseObject({ limit: z.number(), nextCursor: z.string().nullable() }),
  }),
});

const seriesSchema = z.looseObject({
  key: z.string(),
  source: z.enum(['channel', 'param']),
  unit: z.string().nullable(),
  points: z.array(
    z.looseObject({
      timestamp: isoDateTime().describe('Bucket start.'),
      avg: z.number(),
      min: z.number(),
      max: z.number(),
    })
  ),
});

export const vehicleSeriesResponses = responseSchemas({
  200: z.looseObject({
    vehicleId: z.string(),
    from: isoDateTime(),
    to: isoDateTime(),
    bucketSeconds: z.number(),
    series: z.array(seriesSchema),
  }),
});
