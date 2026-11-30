import { CreateSensorSchema, SENSOR_TYPE_KEYS, UpdateSensorSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, listResponse, responseSchemas } from '../../../lib/openapi/response.js';

export const vehicleParam = z.object({
  id: z.string().min(1).describe('Vehicle ID (UUID), as returned by listVehicles.'),
});

export const sensorParams = z.object({
  id: z.string().min(1).describe('Vehicle ID (UUID).'),
  sensorId: z.string().min(1).describe('Sensor ID, as returned by listVehicleSensors.'),
});

export const createSensorBody = CreateSensorSchema;
export const updateSensorBody = UpdateSensorSchema;

const point = z.object({ x: z.number(), y: z.number() });

const sensorSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  type: z.enum(SENSOR_TYPE_KEYS).describe('Fixed type from the catalogue in @routly/shared.'),
  name: z.string().describe('What expressions call it, e.g. `fuelLevel` reads as `$fuelLevel`.'),
  index: z.number().int().describe('Which one of its type: tank 2, driver slot 2.'),
  parameter: z.string().describe('Message parameter, or a formula when config.mode is virtual.'),
  unit: z.string().nullable(),
  calculationTable: z.array(point),
  lowerBound: z.number().nullable(),
  upperBound: z.number().nullable(),
  minValue: z.number().nullable(),
  maxValue: z.number().nullable(),
  smoothing: z.number().int(),
  validatorId: z.string().nullable(),
  showInTooltip: z.boolean(),
  showInTable: z.boolean(),
  description: z.string().nullable(),
  config: z.record(z.string(), z.unknown()),
  channel: z
    .string()
    .nullable()
    .describe(
      'The normalized field this sensor fills (speed, ignition, fuelLevel…), or null when it is read by name.'
    ),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const sensorListResponses = responseSchemas({
  200: listResponse(sensorSchema).extend({
    fromSensors: z
      .boolean()
      .describe(
        "False when the unit's shared mapping could not be written as a sensor list and still reads it; the list is then empty and read-only."
      ),
    source: z
      .enum(['mapping', 'unit'])
      .describe(
        '`mapping`: the unit reads the shared tracker mapping and this list is generated from it, not stored. `unit`: the unit has its own list.'
      ),
  }),
});
export const sensorResponses = responseSchemas({ 200: sensorSchema, 201: sensorSchema });
