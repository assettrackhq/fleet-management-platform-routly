import { GeoJSONPolygonSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, paginatedResponse, responseSchemas } from '../../lib/openapi/response.js';

/**
 * Response schemas for the geofences operations.
 *
 * `@routly/shared` holds the geofence *input* schemas, not the wire output
 * (which carries `group`/`vehicles` relations and `_count` rollups), so the
 * output shapes are declared here — except `GeoJSONPolygonSchema`, which is
 * the same schema writes are validated against. Every schema lists each field
 * the frontend reads (`apps/frontend/src/lib/api/geofences/types.ts`).
 */
// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

const geofenceTypeSchema = z.enum(['POLYGON', 'CIRCLE']);

export const geofenceCategorySchema = z.enum([
  'DEPOT',
  'WAREHOUSE',
  'CUSTOMER',
  'WORK_SITE',
  'GAS_STATION',
  'SERVICE_CENTER',
  'REST_AREA',
  'NO_GO_ZONE',
  'DANGER_ZONE',
  'SCHOOL_ZONE',
  'TERRITORY',
  'CUSTOM',
]);

const geofenceGroupRefSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  color: z.string(),
});

export const geofenceVehicleRefSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  plateNumber: z.string(),
});

/** Scalar Prisma columns, as `transformGeofenceResponse` and the CRUD sends them. */
const geofenceScalars = {
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  type: geofenceTypeSchema,
  // Null for CIRCLE geofences and when `includeGeometry=false`.
  geometry: GeoJSONPolygonSchema.nullable().optional(),
  centerLat: z.number().nullable(),
  centerLon: z.number().nullable(),
  radius: z.number().nullable(),
  color: z.string(),
  category: geofenceCategorySchema,
  speedLimit: z.number().nullable(),
  alertOnEnter: z.boolean(),
  alertOnExit: z.boolean(),
  alertMinDwell: z.number().nullable(),
  alertMaxDwell: z.number().nullable(),
  activeStartTime: z.string().nullable(),
  activeEndTime: z.string().nullable(),
  activeDays: z.array(z.number()),
  applyToAll: z.boolean(),
  isActive: z.boolean(),
  groupId: z.string().nullable(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
};

/** `transformGeofenceResponse()` output — GET /v1/geofences. */
const geofenceListItemSchema = z.looseObject({
  ...geofenceScalars,
  group: geofenceGroupRefSchema.nullable().optional(),
  vehicleCount: z.number(),
  eventCount: z.number(),
});

/** GET /v1/geofences/:id, POST, PATCH — full row + relations. */
const geofenceDetailSchema = z.looseObject({
  ...geofenceScalars,
  group: geofenceGroupRefSchema.nullable().optional(),
  vehicles: z.array(geofenceVehicleRefSchema),
});

// ---------------------------------------------------------------------------
// GET /v1/geofences, GET /v1/geofences/:id, POST, PATCH
// ---------------------------------------------------------------------------

export const geofenceListResponses = responseSchemas({
  200: paginatedResponse(geofenceListItemSchema),
});

export const geofenceDetailResponses = responseSchemas({ 200: geofenceDetailSchema });

export const geofenceCreateResponses = responseSchemas({ 201: geofenceDetailSchema });

export const geofenceUpdateResponses = responseSchemas({ 200: geofenceDetailSchema });
