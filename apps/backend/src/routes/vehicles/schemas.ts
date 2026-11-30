import { AssetClasses, CreateSensorSchema, patchOf } from '@routly/shared';
import { z } from 'zod';
import {
  COLLECTION_MAX_LIMIT,
  createPaginationSchema,
  dateSchema,
  queryBoolean,
  queryStateList,
  searchSchema,
} from '../../schemas/common.js';
import { describeFields, describeLike, pageDescriptions } from '../../schemas/describe.js';
import { vehiclePropertyFields } from './propertySchemas.js';
// Parameter schemas
export const vehicleIdParam = z.object({
  id: z.string().describe('Vehicle ID (UUID), as returned by listVehicles.'),
});
// Re-export dateSchema for backwards compatibility
export { dateSchema };

const vehicleStatusEnum = z.enum(['moving', 'parked', 'idle', 'offline']);
const STATE_LIST_DESCRIPTION =
  'Only vehicles holding any of these active states, comma-separated (a repeated state= reads the same): system slugs (moving, idling, parked, offline, in-geofence) or configured event slugs: a stateful type while its interval is open, a POINT type with a hold time while its last event is inside the hold. Together with status, a vehicle must also be in that status.';
// Query schema for vehicle list (extends common pagination + search)
export const vehicleQuerySchema = describeFields(
  createPaginationSchema({ maxLimit: COLLECTION_MAX_LIMIT })
    .merge(searchSchema)
    .extend({
      groupId: z.string().uuid().optional(),
      driverId: z.string().uuid().optional(),
      isActive: queryBoolean(
        'true for active vehicles, false for deactivated ones. Omit for both.'
      ),
      date: dateSchema,
      from: dateSchema,
      to: dateSchema,
      status: vehicleStatusEnum.optional(),
      sort: z
        .enum(['name', 'status', 'lastSeen', 'speed', 'trips', 'distance', 'driver', 'driverSince'])
        .optional()
        .default('name'),
      dir: z.enum(['asc', 'desc']).optional().default('asc'),
      state: queryStateList(STATE_LIST_DESCRIPTION),
    }),
  {
    ...pageDescriptions(20, COLLECTION_MAX_LIMIT),
    search: 'Case-insensitive substring match on vehicle name or plate number.',
    groupId: 'Only vehicles in this group or any group below it (UUID).',
    driverId:
      'Only vehicles currently driven by this driver: the open assignment first, the static default where none is open (UUID).',
    date: 'Single day (YYYY-MM-DD) the daily stats cover. Defaults to today. Ignored when from or to is set.',
    from: 'First day (YYYY-MM-DD, inclusive) of the stats window. Defaults to the day of to.',
    to: 'Last day (YYYY-MM-DD, inclusive) of the stats window. Defaults to the day of from.',
    status:
      'Only vehicles in this live status: moving, parked, idle or offline. Derived from the latest telemetry, so slower on large fleets.',
    sort: 'Order rows by name, live status, last signal, speed, trips, distance, current driver or when the current stint began. Anything but name is derived outside the vehicle row and reads the whole filtered set, so slower on large fleets.',
    dir: 'Sort direction.',
    state: STATE_LIST_DESCRIPTION,
  }
);
export const vehicleNeighboursQuerySchema = vehicleQuerySchema.omit({ page: true, limit: true });
// VIN validation: 17 chars, alphanumeric except I, O, Q
export const vinSchema = z
  .string()
  .length(17)
  .regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'VIN must be 17 alphanumeric characters (excluding I, O, Q)')
  .optional()
  .nullable();
// Create vehicle schema
export const createVehicleSchema = z
  .object({
    name: z.string().min(1).max(100).describe('Display name, 1-100 characters.'),
    plateNumber: z.string().min(1).max(20).describe('Licence plate, 1-20 characters.'),
    brand: z.string().max(50).optional().nullable().describe('Manufacturer, e.g. "Volvo".'),
    model: z.string().max(50).optional().nullable().describe('Model name, e.g. "FH16".'),
    year: z.number().int().min(1900).max(2100).optional().nullable().describe('Model year.'),
    color: z.string().max(30).optional().nullable().describe('Body colour, free text.'),
    vin: vinSchema.describe('Vehicle identification number: 17 characters, no I, O or Q.'),
    driverId: z
      .string()
      .uuid()
      .optional()
      .nullable()
      .describe('Driver to assign (UUID). Must belong to the organization.'),
    groupId: z
      .string()
      .uuid()
      .optional()
      .nullable()
      .describe('Group to place the vehicle in (UUID). Must belong to the organization.'),
    fuelTankVolume: z
      .number()
      .min(0)
      .max(1000)
      .optional()
      .nullable()
      .describe('Fuel tank capacity in litres, 0-1000.'),
    initialMileage: z
      .number()
      .min(0)
      .optional()
      .nullable()
      .describe('Odometer reading in km at the time the vehicle was added.'),
    speedLimit: z
      .number()
      .int()
      .min(0)
      .max(300)
      .optional()
      .nullable()
      .describe('Speeding threshold in km/h, 0-300.'),
    // Whether the thing has an engine of its own. It decides which statuses it
    // can be in, so it is part of creating one rather than a later detail.
    assetClass: z
      .enum(AssetClasses)
      .optional()
      .describe(
        'POWERED has its own engine (statuses moving, idle, parked, offline). UNPOWERED is a trailer or similar and is never idle.'
      ),
    insuranceExpiry: z.coerce
      .date()
      .optional()
      .nullable()
      .describe('When the insurance policy expires; reminders warn ahead of it. Null clears it.'),
    inspectionExpiry: z.coerce
      .date()
      .optional()
      .nullable()
      .describe(
        'When the technical inspection expires; reminders warn ahead of it. Null clears it.'
      ),
    ...vehiclePropertyFields,
  })
  .strict()
  .omit({ customFields: true });

export const updateVehicleSchema = describeLike(patchOf(createVehicleSchema), createVehicleSchema);

// Track query validation schema
export const trackQuerySchema = z.object({
  from: z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid from date')
    .describe('Start of the range, ISO 8601 UTC date-time. Must be before to.'),
  to: z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid to date')
    .describe('End of the range, ISO 8601 UTC date-time. The range may span at most 31 days.'),
  limit: z.coerce
    .number()
    .int()
    .min(100)
    .max(50000)
    .default(5000)
    .describe('Maximum number of GPS points returned, 100-50000. Defaults to 5000.'),
  sampling: queryBoolean(
    'When true, thin the track evenly to fit limit; when false, return the first limit points.'
  ).prefault(true),
});

// Sensor config validation schema
export const sensorValidationSchema = z.object({
  sensor: CreateSensorSchema.describe(
    "One of the unit's sensors to try (#110), saved or being edited: it is checked, and read from `message` or the unit's last stored messages beside its other sensors."
  ),
  sensorId: z
    .string()
    .optional()
    .describe('The saved sensor `sensor` edits, so the preview reads the edit instead of it.'),
  message: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('A raw device message to read `sensor` from; without one, the last 10 stored.'),
});

// Status update schema
export const statusUpdateSchema = z.object({
  isActive: z.boolean().describe('true to activate the vehicle, false to deactivate it.'),
});

// Driver assignment schema
export const driverAssignSchema = z.object({
  driverId: z.string().uuid().describe('Driver to assign (UUID). Must belong to the organization.'),
});
