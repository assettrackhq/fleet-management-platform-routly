import { DriverSchema } from '@routly/shared';
import { z } from 'zod';
import {
  isoDateTime,
  listResponse,
  paginatedResponse,
  responseSchemas,
} from '../../lib/openapi/response.js';

/**
 * Response schemas for the drivers operations.
 *
 * Where `@routly/shared` already describes the shape (`DriverSchema` — the
 * same schema the frontend reads), it is reused rather than redeclared: one
 * source for the wire shape on both sides. Domain-specific envelopes (detail
 * with vehicles, driver-vehicles, assignments) are declared here, listing
 * every field the frontend reads.
 */

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

const driverVehicleSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  plateNumber: z.string(),
  isActive: z.boolean(),
});

/** `serializeDriver(driver)` — the bare row create/update send. */
const driverBareSchema = DriverSchema;

const driverListItemSchema = DriverSchema.extend({
  vehicleCount: z.number(),
});

const driverDetailSchema = DriverSchema.extend({
  vehicles: z.array(driverVehicleSchema),
  vehicleCount: z.number(),
});

// ---------------------------------------------------------------------------
// GET /v1/drivers, GET /v1/drivers/:id, POST, PATCH (bare rows)
// ---------------------------------------------------------------------------

export const driverListResponses = responseSchemas({
  200: paginatedResponse(driverListItemSchema),
});

export const driverDetailResponses = responseSchemas({ 200: driverDetailSchema });

export const driverCreateResponses = responseSchemas({ 201: driverBareSchema });

export const driverUpdateResponses = responseSchemas({ 200: driverBareSchema });

// ---------------------------------------------------------------------------
// GET /v1/drivers/:id/vehicles
// ---------------------------------------------------------------------------

const driverVehiclesSchema = z.looseObject({
  driverId: z.string(),
  vehicles: z.array(
    driverVehicleSchema.extend({
      brand: z.string().nullable().optional(),
      model: z.string().nullable().optional(),
    })
  ),
});

export const driverVehiclesResponses = responseSchemas({ 200: driverVehiclesSchema });

// ---------------------------------------------------------------------------
// GET /v1/driver-assignments (unpaginated `{ data }` envelope)
// ---------------------------------------------------------------------------

const assignmentItemSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  driverId: z.string(),
  startedAt: isoDateTime(),
  // Null while this is the current assignment.
  endedAt: isoDateTime().nullable().optional(),
  source: z.enum(['DEVICE_KEY', 'MANUAL']),
  driverKey: z.string().nullable().optional(),
  createdAt: isoDateTime(),
  Driver: z.looseObject({ id: z.string(), name: z.string() }).optional(),
  Vehicle: z.looseObject({ id: z.string(), name: z.string(), plateNumber: z.string() }).optional(),
});

export const assignmentListResponses = responseSchemas({
  200: listResponse(assignmentItemSchema),
});
