import { z } from 'zod';
import {
  cursorResponse,
  isoDateTime,
  listResponse,
  responseSchemas,
} from '../../lib/openapi/response.js';

/**
 * Response schemas for the maintenance operations — plans, records, costs and
 * the summary (see `lib/openapi/response.ts` for the mechanism); templates are
 * in `responses.templates.ts`.
 *
 * No `@routly/shared` schema describes these shapes (the frontend reads them
 * through its own views in `apps/frontend/src/lib/api/maintenance.ts`), so they
 * are declared here, listing every field the frontend reads. Units are the
 * garage's — kilometres, engine hours, days — converted from storage units at
 * the `present.ts` boundary. Dates arrive as ISO strings after serialization.
 */

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

const vehicleRefSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  plateNumber: z.string(),
});

const maintenanceStatusSchema = z.enum(['OK', 'DUE_SOON', 'OVERDUE']);

const maintenanceLegSchema = z.looseObject({
  basis: z.enum(['DISTANCE', 'ENGINE_HOURS', 'TIME']),
  status: maintenanceStatusSchema,
  /** Kilometres, engine hours or days — whichever this leg measures. */
  remaining: z.number(),
  /** A reading for the two counters; an ISO timestamp for the calendar. */
  dueAt: z.union([z.number(), isoDateTime()]),
  /** Elapsed share of the interval, 0 at origin, past 1 when overdue. */
  progress: z.number(),
  /** False when the vehicle has no reading on this axis. */
  hasReading: z.boolean(),
  /** True when the counter reads behind the origin (recalibration). */
  readingBehindOrigin: z.boolean(),
});

// ---------------------------------------------------------------------------
// Plans: GET list, POST, PATCH (standing included); complete answers a record
// ---------------------------------------------------------------------------

export const maintenancePlanSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  vehicle: vehicleRefSchema,
  name: z.string(),
  notes: z.string().nullable(),
  intervalKm: z.number().nullable(),
  intervalHours: z.number().nullable(),
  intervalDays: z.number().nullable(),
  leadKm: z.number().nullable(),
  leadHours: z.number().nullable(),
  leadDays: z.number().nullable(),
  lastServiceAt: isoDateTime().nullable(),
  lastServiceKm: z.number().nullable(),
  lastServiceHours: z.number().nullable(),
  isEnabled: z.boolean(),
  /** The template this plan was applied from, if it still follows one. */
  sourceTemplateId: z.string().nullable(),
  status: maintenanceStatusSchema,
  legs: z.array(maintenanceLegSchema),
  /** The leg the status came from. Null on a plan with no interval set. */
  leading: maintenanceLegSchema.nullable(),
  odometerKm: z.number(),
  engineHours: z.number(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const planListResponses = responseSchemas({ 200: listResponse(maintenancePlanSchema) });

export const planCreateResponses = responseSchemas({ 201: maintenancePlanSchema });

export const bulkPlanResponses = responseSchemas({
  201: z.looseObject({
    created: z.array(maintenancePlanSchema),
    failed: z.array(z.looseObject({ vehicleId: z.string(), reason: z.string() })),
  }),
});

export const planUpdateResponses = responseSchemas({ 200: maintenancePlanSchema });

// ---------------------------------------------------------------------------
// Records: the plan completion (201) and the standalone log share one shape
// ---------------------------------------------------------------------------

const maintenanceRecordSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  /** Joined on the list; null on rows written without a read-back. */
  vehicle: vehicleRefSchema.nullable(),
  planId: z.string().nullable(),
  name: z.string(),
  status: z.enum(['DETECTED', 'COMPLETED']),
  performedAt: isoDateTime(),
  odometerKm: z.number().nullable(),
  engineHours: z.number().nullable(),
  /** A decimal, so a string: JSON has one number type and it is a float. */
  cost: z.string().nullable(),
  currency: z.string(),
  vendor: z.string().nullable(),
  notes: z.string().nullable(),
  location: z.string().nullable(),
  items: z.array(
    z.looseObject({
      id: z.string(),
      kind: z.enum(['PART', 'LABOUR']),
      description: z.string(),
      partNumber: z.string().nullable(),
      quantity: z.string(),
      unitPrice: z.string(),
      lineTotal: z.string(),
    })
  ),
  attachments: z.array(
    z.looseObject({
      id: z.string(),
      fileName: z.string(),
      mimeType: z.string(),
      sizeBytes: z.number(),
      createdAt: isoDateTime(),
    })
  ),
  createdById: z.string().nullable(),
  createdAt: isoDateTime(),
});

export const planCompleteResponses = responseSchemas({ 201: maintenanceRecordSchema });

export const recordListResponses = responseSchemas({
  200: cursorResponse(maintenanceRecordSchema),
});

export const recordPatchResponses = responseSchemas({ 200: maintenanceRecordSchema });

export const recordGetResponses = responseSchemas({ 200: maintenanceRecordSchema });

const attachmentSchema = z.looseObject({
  id: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  createdAt: isoDateTime(),
});

export const attachmentUploadResponses = responseSchemas({
  201: z.looseObject({ data: z.array(attachmentSchema) }),
});

export const costsResponses = responseSchemas({
  200: z.looseObject({
    rows: z.array(
      z.looseObject({
        vehicleId: z.string(),
        name: z.string().nullable(),
        currency: z.string(),
        distanceKm: z.number(),
        records: z.number(),
        costTotal: z.number(),
        costParts: z.number(),
        costLabour: z.number(),
        per1000km: z.number().nullable(),
      })
    ),
    filters: z.looseObject({
      from: z.string(),
      to: z.string(),
      vehicleIds: z.array(z.string()).optional(),
    }),
  }),
});

export const recordCreateResponses = responseSchemas({ 201: maintenanceRecordSchema });

// ---------------------------------------------------------------------------
// Summary: the overview in one call — counters, worst standings, latest rows
// ---------------------------------------------------------------------------

export const summaryResponses = responseSchemas({
  200: z.looseObject({
    counters: z.looseObject({
      total: z.number(),
      ok: z.number(),
      dueSoon: z.number(),
      overdue: z.number(),
    }),
    attention: z.array(maintenancePlanSchema),
    recent: z.array(maintenanceRecordSchema),
  }),
});
