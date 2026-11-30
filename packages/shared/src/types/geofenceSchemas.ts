import { z } from 'zod';
import { GeofenceCategory, GeofenceType } from './geofenceEnums.js';
import { GeoJSONPolygonSchema } from './geofenceGeometry.js';
import { patchOf } from './patch.js';
import { queryBoolean } from './query.js';

// ============================================
// Query Schemas
// ============================================

export const GeofencesQueryParamsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  search: z.string().optional(),
  category: z.nativeEnum(GeofenceCategory).optional(),
  groupId: z.string().uuid().optional(),
  isActive: queryBoolean.optional(),
  includeGeometry: queryBoolean.optional().default(false),
});
export type GeofencesQueryParams = z.infer<typeof GeofencesQueryParamsSchema>;

// ============================================
// Create/Update Schemas
// ============================================

// Base schema without refinements (for .partial() to work)
const GeofenceBaseSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional().nullable(),

  // Type
  type: z.nativeEnum(GeofenceType).default('POLYGON'),

  // Polygon geometry
  geometry: GeoJSONPolygonSchema.optional().nullable(),

  // Circle geometry
  centerLat: z.number().min(-90).max(90).optional().nullable(),
  centerLon: z.number().min(-180).max(180).optional().nullable(),
  radius: z.number().min(10).max(100000).optional().nullable(), // 10m - 100km

  // Visual
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid color format')
    .default('#3B82F6'),

  // Category
  category: z.nativeEnum(GeofenceCategory).default('CUSTOM'),

  // Speed limit
  speedLimit: z.number().int().min(0).max(300).optional().nullable(),

  // Alert settings
  alertOnEnter: z.boolean().default(true),
  alertOnExit: z.boolean().default(true),
  alertMinDwell: z.number().int().min(1).max(1440).optional().nullable(), // 1 min - 24h
  alertMaxDwell: z.number().int().min(1).max(1440).optional().nullable(),

  // Schedule
  activeStartTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)')
    .optional()
    .nullable(),
  activeEndTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)')
    .optional()
    .nullable(),
  activeDays: z.array(z.number().int().min(0).max(6)).optional(),

  // Assignment
  applyToAll: z.boolean().default(true),
  vehicleIds: z.array(z.string().uuid()).optional(),

  // Group
  groupId: z.string().uuid().optional().nullable(),
});

export const CreateGeofenceSchema = GeofenceBaseSchema.refine(
  (data) => {
    if (data.type === 'POLYGON') {
      return data.geometry !== null && data.geometry !== undefined;
    }
    return true;
  },
  { message: 'Polygon geometry is required for POLYGON type', path: ['geometry'] }
).refine(
  (data) => {
    if (data.type === 'CIRCLE') {
      return (
        data.centerLat !== null &&
        data.centerLat !== undefined &&
        data.centerLon !== null &&
        data.centerLon !== undefined &&
        data.radius !== null &&
        data.radius !== undefined
      );
    }
    return true;
  },
  { message: 'Center coordinates and radius are required for CIRCLE type', path: ['centerLat'] }
);

export type CreateGeofenceInput = z.infer<typeof CreateGeofenceSchema>;

// Update schema is partial (all fields optional), but a type switch must
// arrive with a complete new half: PATCH {type:'CIRCLE'} without center and
// radius (or POLYGON without geometry) would validate and then silently
// never match anything.
export const UpdateGeofenceSchema = patchOf(GeofenceBaseSchema).superRefine((data, ctx) => {
  if (data.type === 'CIRCLE') {
    for (const field of ['centerLat', 'centerLon', 'radius'] as const) {
      if (data[field] === undefined || data[field] === null) {
        ctx.addIssue({
          code: 'custom',
          message: 'Center coordinates and radius are required when switching to CIRCLE type',
          path: [field],
        });
      }
    }
  }
  if (data.type === 'POLYGON' && (data.geometry === undefined || data.geometry === null)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Polygon geometry is required when switching to POLYGON type',
      path: ['geometry'],
    });
  }
});
export type UpdateGeofenceInput = z.infer<typeof UpdateGeofenceSchema>;
