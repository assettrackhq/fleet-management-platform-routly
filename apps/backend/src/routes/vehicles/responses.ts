import {
  CustomFieldValuesSchema,
  EventResponseSchema,
  VehicleResponseSchema,
} from '@routly/shared';
import { z } from 'zod';
import {
  isoDate,
  isoDateTime,
  paginatedResponse,
  responseSchemas,
} from '../../lib/openapi/response.js';
import { stateCatalogSchema } from '../../services/fleetStream/liveSchemas.js';
import { vehicleDeviceSchema } from './deviceInfo.js';

/**
 * Response schemas for the 22 vehicles operations — the pilot for typing all
 * API responses (see `lib/openapi/response.ts` for the mechanism).
 *
 * Where `@routly/shared` already describes the shape (`VehicleResponseSchema`
 * and friends — the same schemas the frontend reads), it is reused rather than
 * redeclared: one source for the wire shape on both sides. Domain-specific
 * envelopes (track, summary, commands, event-configs) are declared here,
 * listing every field the frontend reads — an unlisted field stays valid at
 * runtime but vanishes from SDK types, which is the same as broken for the
 * frontend migration.
 */

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

const todayStatsSchema = z.object({
  distance: z.number(),
  maxSpeed: z.number(),
  avgSpeed: z.number(),
  points: z.number(),
  trips: z.number(),
  speedingCount: z.number(),
  harshCount: z.number(),
  idleMinutes: z.number(),
  fuelUsed: z.number(),
});

/** `lastPosition` as the list sends it: fuel 0 reads as "no reading". */
const listPositionSchema = z.object({
  lat: z.number(),
  lon: z.number(),
  speed: z.number(),
  course: z.number().nullable(),
  timestamp: isoDateTime(),
  /** Null for a towed asset: it has no engine, so the column is a default, not a reading. */
  ignition: z.boolean().nullable(),
  fuelLevel: z.number().nullable(),
});

/** `lastPosition` as the detail sends it: the list's fields plus mileage. */
const detailPositionSchema = listPositionSchema.extend({
  mileage: z.number(),
});

const vehicleSchema = VehicleResponseSchema.extend({ customFields: CustomFieldValuesSchema });

const vehicleListItemSchema = vehicleSchema.extend({
  deviceType: z.string().nullable(),
  sensorCount: z.number().int(),
  lastPosition: listPositionSchema.nullable(),
  todayStats: todayStatsSchema,
});

const vehicleDetailSchema = vehicleSchema.extend({
  lastPosition: detailPositionSchema.nullable(),
  todayStats: todayStatsSchema,
  recentEvents: z.array(EventResponseSchema),
  device: vehicleDeviceSchema,
  createdBy: z
    .string()
    .nullable()
    .describe(
      'Name of the user who created the vehicle, from its audit record; null when unknown.'
    ),
});

// ---------------------------------------------------------------------------
// GET /v1/vehicles, GET /v1/vehicles/:id, POST, PATCH (bare rows)
// ---------------------------------------------------------------------------

export const vehicleListResponses = responseSchemas({
  200: paginatedResponse(vehicleListItemSchema),
});

export const vehicleDetailResponses = responseSchemas({ 200: vehicleDetailSchema });

export const vehicleCreateResponses = responseSchemas({ 201: vehicleSchema });

export const vehicleUpdateResponses = responseSchemas({ 200: vehicleSchema });

// ---------------------------------------------------------------------------
// GET /v1/vehicles/summary
// ---------------------------------------------------------------------------

export const fleetSummarySchema = z.object({
  total: z.number(),
  statusCounts: z.object({
    moving: z.number(),
    // The stored status is `parked`; the summary renames it for the dashboard.
    stopped: z.number(),
    idle: z.number(),
    offline: z.number(),
  }),
  /** Vehicles holding each state the unit list shows: the legend's order and colours. */
  stateCounts: z.array(stateCatalogSchema.extend({ count: z.number().int() })),
  dailyStats: z.object({
    trips: z.number(),
    distance: z.number(),
    speedingEvents: z.number(),
    harshEvents: z.number(),
    idleMinutes: z.number(),
  }),
  date: isoDate(),
});

export const fleetSummaryResponses = responseSchemas({ 200: fleetSummarySchema });

// ---------------------------------------------------------------------------
// GET /v1/vehicles/:id/track
// ---------------------------------------------------------------------------

const trackPointSchema = z.object({
  timestamp: isoDateTime(),
  lat: z.number(),
  lon: z.number(),
  speed: z.number(),
  course: z.number().nullable(),
  // 0/1 from telemetry here, unlike the boolean in `lastPosition`.
  ignition: z.number(),
});

const trackSchema = z.object({
  vehicleId: z.string(),
  from: isoDateTime(),
  to: isoDateTime(),
  points: z.array(trackPointSchema),
  count: z.number(),
  limited: z.boolean(),
  // Only on the no-tracker variant, alongside an empty `points`.
  message: z.string().optional(),
});

export const vehicleTrackResponses = responseSchemas({ 200: trackSchema });

export {
  accumulatorsResponses,
  calibrateResponses,
  cancelCommandResponses,
  commandCapabilitiesResponses,
  deviceResultResponses,
  driverAssignmentResponses,
  sendCommandResponses,
  sensorValidationResponses,
  vehicleCommandsResponses,
} from './responsesOperations.js';
