import { z } from 'zod';
import { patchOf } from './patch.js';
import { queryBoolean } from './query.js';

// ============================================
// Driver Query Parameters
// ============================================

export const DriversQueryParamsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  // Matches the backend's COLLECTION_MAX_LIMIT: the fleet screen filters the
  // whole roster in memory beside the vehicles, so it has to fetch all of it.
  limit: z.coerce.number().int().min(1).max(1000).optional().default(20),
  search: z.string().optional(),
  isActive: queryBoolean.optional(),
  /** Filter to drivers that have (true) / lack (false) a telemetry driver key. */
  hasDriverKey: queryBoolean.optional(),
});

// Input type (before defaults applied)
export type DriversQueryParamsInput = {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  hasDriverKey?: boolean;
};

export type DriversQueryParams = z.infer<typeof DriversQueryParamsSchema>;

// ============================================
// Driver Create/Update Schemas
// ============================================

export const CreateDriverSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  phone: z.string().max(20).nullable().optional(),
  email: z.string().email('Invalid email').nullable().optional().or(z.literal('')),
  licenseNumber: z.string().max(50).nullable().optional(),
  licenseExpiry: z.coerce.date().nullable().optional(),
  /** Telemetry driver key (iButton/RFID) used for auto-identification. */
  driverKey: z.string().min(1).max(100).nullable().optional(),
  /** iButton id (Dallas key), informational/secondary identifier. */
  iButtonId: z.string().min(1).max(100).nullable().optional(),
});

export type CreateDriver = z.infer<typeof CreateDriverSchema>;

export const UpdateDriverSchema = patchOf(CreateDriverSchema);
export type UpdateDriver = z.infer<typeof UpdateDriverSchema>;

// ============================================
// Driver Assignment Schemas
// ============================================
