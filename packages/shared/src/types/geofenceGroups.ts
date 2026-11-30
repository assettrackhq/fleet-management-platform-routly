import { z } from 'zod';
import { GeofenceEventType } from './geofenceEnums.js';
import { patchOf } from './patch.js';

// ============================================
// Group Schemas
// ============================================

export const CreateGeofenceGroupSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional().nullable(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default('#6B7280'),
});
export type CreateGeofenceGroupInput = z.infer<typeof CreateGeofenceGroupSchema>;

export const UpdateGeofenceGroupSchema = patchOf(CreateGeofenceGroupSchema);
export type UpdateGeofenceGroupInput = z.infer<typeof UpdateGeofenceGroupSchema>;

// ============================================
// Event Query Schemas
// ============================================

export const GeofenceEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  vehicleId: z.string().uuid().optional(),
  eventType: z.nativeEnum(GeofenceEventType).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export type GeofenceEventsQuery = z.infer<typeof GeofenceEventsQuerySchema>;

// ============================================
// Visit Report Schema
// ============================================

export const GeofenceVisitsQuerySchema = z.object({
  vehicleId: z.string().uuid().optional(),
  from: z.coerce.date(),
  to: z.coerce.date(),
  limit: z.coerce.number().int().min(100).max(50000).optional().default(5000),
});
export type GeofenceVisitsQuery = z.infer<typeof GeofenceVisitsQuerySchema>;

// ============================================
// Point Check Schema
// ============================================

export const CheckPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  vehicleId: z.string().uuid().optional(),
});
export type CheckPointInput = z.infer<typeof CheckPointSchema>;
