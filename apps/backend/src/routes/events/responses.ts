import { EventResponseSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, paginatedResponse, responseSchemas } from '../../lib/openapi/response.js';
import { eventTypeItemSchema } from '../admin/event-types/index.js';

/**
 * Response schemas for the events operations.
 *
 * `EventResponseSchema` from `@routly/shared` covers the list and detail
 * rows (the same shape the frontend reads); the trip-events, summary and
 * event-types envelopes are declared here, listing every field the frontend
 * reads.
 */

// ---------------------------------------------------------------------------
// GET /v1/events, GET /v1/vehicles/:id/events, GET /v1/events/:id
// ---------------------------------------------------------------------------

export const eventListResponses = responseSchemas({
  200: paginatedResponse(EventResponseSchema),
});

export const eventDetailResponses = responseSchemas({ 200: EventResponseSchema });

export const vehicleEventsResponses = responseSchemas({
  200: paginatedResponse(EventResponseSchema),
});

// ---------------------------------------------------------------------------
// GET /v1/events/summary
// ---------------------------------------------------------------------------

const eventSummarySchema = z.looseObject({
  summary: z.record(z.string(), z.number()),
  total: z.number(),
  period: z.looseObject({
    from: isoDateTime().nullable(),
    to: isoDateTime().nullable(),
  }),
});

export const eventSummaryResponses = responseSchemas({ 200: eventSummarySchema });

// ---------------------------------------------------------------------------
// GET /v1/events/trips
// ---------------------------------------------------------------------------

const tripEventItemSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  vehicle: z
    .looseObject({
      id: z.string(),
      name: z.string(),
      plateNumber: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  startTime: isoDateTime().nullable(),
  endTime: isoDateTime(),
  duration: z.number().nullable().optional(),
  distance: z.number().nullable().optional(),
  maxSpeed: z.number().nullable().optional(),
  avgSpeed: z.number().nullable().optional(),
  startLocation: z.looseObject({ lat: z.number(), lon: z.number() }).nullable().optional(),
});

export const tripEventsResponses = responseSchemas({
  200: paginatedResponse(tripEventItemSchema),
});

// ---------------------------------------------------------------------------
// GET /v1/event-types
// ---------------------------------------------------------------------------

const eventTypesSchema = z.looseObject({
  data: z.array(eventTypeItemSchema),
  count: z.number(),
});

export const eventTypesResponses = responseSchemas({ 200: eventTypesSchema });
