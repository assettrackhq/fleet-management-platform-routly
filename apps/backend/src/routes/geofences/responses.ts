import { z } from 'zod';
import {
  isoDateTime,
  listResponse,
  paginatedResponse,
  responseSchemas,
} from '../../lib/openapi/response.js';
import { geofenceCategorySchema, geofenceVehicleRefSchema } from './responsesCore.js';

// The geofence read/write responses live in responsesCore.ts; re-exported so importers keep this path.
export {
  geofenceCreateResponses,
  geofenceDetailResponses,
  geofenceListResponses,
  geofenceUpdateResponses,
} from './responsesCore.js';

const geofenceEventTypeSchema = z.enum([
  'ENTER',
  'EXIT',
  'DWELL_MIN_ALERT',
  'DWELL_MAX_ALERT',
  'SPEEDING_IN_ZONE',
]);

// ---------------------------------------------------------------------------
// GET /v1/geofences/:id/events
// ---------------------------------------------------------------------------

const geofenceEventItemSchema = z.looseObject({
  id: z.string(),
  geofenceId: z.string(),
  vehicleId: z.string(),
  vehicle: geofenceVehicleRefSchema,
  eventType: geofenceEventTypeSchema,
  timestamp: isoDateTime(),
  lat: z.number(),
  lon: z.number(),
  speed: z.number().nullable(),
  dwellMinutes: z.number().nullable(),
  createdAt: isoDateTime(),
});

export const geofenceEventsResponses = responseSchemas({
  200: paginatedResponse(geofenceEventItemSchema),
});

// ---------------------------------------------------------------------------
// GET /v1/geofences/:id/visits (paired enter/exit report)
// ---------------------------------------------------------------------------

const visitSchema = z.looseObject({
  vehicleId: z.string(),
  vehicle: geofenceVehicleRefSchema,
  enterTime: isoDateTime(),
  // Null while the vehicle has not exited yet.
  exitTime: isoDateTime().nullable(),
  enterLat: z.number(),
  enterLon: z.number(),
  exitLat: z.number().nullable(),
  exitLon: z.number().nullable(),
  durationMinutes: z.number().nullable(),
});

const visitReportSchema = z.looseObject({
  geofenceId: z.string(),
  geofenceName: z.string(),
  from: isoDateTime(),
  to: isoDateTime(),
  visits: z.array(visitSchema),
  totalVisits: z.number(),
  totalEvents: z.number(),
  limited: z.boolean(),
});

export const geofenceVisitsResponses = responseSchemas({ 200: visitReportSchema });

// ---------------------------------------------------------------------------
// Geofence groups: GET /v1/geofences/groups, POST, PATCH
// ---------------------------------------------------------------------------

const geofenceGroupItemSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  color: z.string(),
  geofenceCount: z.number(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const geofenceGroupListResponses = responseSchemas({
  200: listResponse(geofenceGroupItemSchema),
});

export const geofenceGroupCreateResponses = responseSchemas({ 201: geofenceGroupItemSchema });

export const geofenceGroupUpdateResponses = responseSchemas({ 200: geofenceGroupItemSchema });

// ---------------------------------------------------------------------------
// POST /v1/geofences/check-point
// ---------------------------------------------------------------------------

const checkPointGeofenceSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  category: geofenceCategorySchema,
  speedLimit: z.number().nullable(),
});

const checkPointResultSchema = z.looseObject({
  lat: z.number(),
  lon: z.number(),
  // Null in the normal path; the key is absent when the body omits vehicleId
  // on the RBAC-denied early return.
  vehicleId: z.string().nullable().optional(),
  geofences: z.array(checkPointGeofenceSchema),
  count: z.number(),
});

export const checkPointResponses = responseSchemas({ 200: checkPointResultSchema });
