import { EVENT_DOMAINS } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../../lib/openapi/response.js';

const triggerTypeSchema = z.enum([
  'THRESHOLD',
  'RANGE',
  'DURATION',
  'GEOFENCE',
  'SENSOR_VALUE',
  'SENSOR_LEAP',
  'DIGITAL_INPUT',
  'EXPRESSION',
]);

/**
 * One event-type row as the reads send it (list, get-by-slug, and the public
 * `/v1/event-types` list — same Prisma row). Exported for `routes/events` so the
 * two endpoints cannot describe the same row two ways.
 */
export const eventTypeItemSchema = z.looseObject({
  id: z.string(),
  /** Null for a system type; a custom type belongs to one organisation. */
  organizationId: z.string().nullable().optional(),
  domain: z.enum(EVENT_DOMAINS),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable().optional(),
  // The Prisma TriggerType enum — the column cannot hold anything else.
  triggerType: triggerTypeSchema,
  triggerConfig: z.record(z.string(), z.unknown()),
  outputConfig: z.record(z.string(), z.unknown()).nullable().optional(),
  severity: z.string(),
  isSystem: z.boolean(),
  isActive: z.boolean(),
  stateMode: z.enum(['STATEFUL', 'POINT']).nullable().optional(),
  displayConfig: z.record(z.string(), z.unknown()).nullable().optional(),
  /** Whether `displayConfig` carries this organization's override of a system type. */
  displayOverridden: z.boolean().optional(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const eventTypeListResponses = responseSchemas({
  200: z.looseObject({ data: z.array(eventTypeItemSchema), count: z.number() }),
});

export const eventTypeDetailResponses = responseSchemas({ 200: eventTypeItemSchema });

export const eventTypeCreateResponses = responseSchemas({ 201: eventTypeItemSchema });

export const eventTypeUpdateResponses = responseSchemas({ 200: eventTypeItemSchema });
