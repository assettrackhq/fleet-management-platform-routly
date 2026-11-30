import { z } from 'zod';
import { cursorResponse, isoDateTime, responseSchemas } from '../../lib/openapi/response.js';

/**
 * Response schemas for the alerts operations.
 *
 * No `@routly/shared` schema describes the wire shape here (the frontend's
 * `lib/api/alerts.ts` types are the checklist instead), so every shape is
 * declared here as a loose object listing each field the frontend reads.
 */

const alertStatusSchema = z.enum(['NEW', 'ACKNOWLEDGED', 'RESOLVED']);
const severitySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

const alertDeliverySchema = z.looseObject({
  channel: z.string(),
  status: z.string(),
  error: z.string().nullable().optional(),
});

const alertItemSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  eventId: z.string().nullable().optional(),
  type: z.string(),
  severity: severitySchema,
  title: z.string(),
  message: z.string(),
  status: alertStatusSchema,
  timestamp: isoDateTime(),
  acknowledgedAt: isoDateTime().nullable().optional(),
  acknowledgedBy: z.string().nullable().optional(),
  acknowledgedByName: z.string().nullable().optional(),
  resolvedAt: isoDateTime().nullable().optional(),
  resolvedBy: z.string().nullable().optional(),
  Vehicle: z
    .looseObject({
      id: z.string(),
      name: z.string(),
      plateNumber: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  Action: z.looseObject({ id: z.string(), name: z.string() }).nullable().optional(),
  deliveries: z.array(alertDeliverySchema).optional(),
});

// ---------------------------------------------------------------------------
// GET /v1/alerts
// ---------------------------------------------------------------------------

const alertsListSchema = cursorResponse(alertItemSchema).extend({
  counts: z.record(z.string(), z.number()),
  facets: z
    .looseObject({
      severity: z.record(z.string(), z.number()),
      type: z.record(z.string(), z.number()),
    })
    .optional(),
});

export const alertListResponses = responseSchemas({ 200: alertsListSchema });

// ---------------------------------------------------------------------------
// PATCH /v1/alerts/:id — the bare updated row, without the list's joins.
// ---------------------------------------------------------------------------

const alertRowSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  eventId: z.string().nullable().optional(),
  type: z.string(),
  severity: severitySchema,
  title: z.string(),
  message: z.string(),
  status: alertStatusSchema,
  timestamp: isoDateTime(),
  acknowledgedAt: isoDateTime().nullable().optional(),
  acknowledgedBy: z.string().nullable().optional(),
  resolvedAt: isoDateTime().nullable().optional(),
  resolvedBy: z.string().nullable().optional(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const alertUpdateResponses = responseSchemas({ 200: alertRowSchema });
