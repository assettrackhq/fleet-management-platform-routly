import { z } from 'zod';
import {
  cursorResponse,
  isoDateTime,
  listResponse,
  responseSchemas,
} from '../../../lib/openapi/response.js';

/** Response schemas of the outbound webhook subscription routes. */

// The masked view (`SubscriptionView`), as every read sends it. `secret` rides
// along only on create and on a rotation, so it stays optional.
const webhookViewSchema = z.looseObject({
  id: z.string(),
  url: z.string(),
  isEnabled: z.boolean(),
  eventTypeFilters: z.array(z.string()),
  headers: z.record(z.string(), z.string()),
  secretMasked: z.string(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
  secret: z.string().optional(),
});

export const webhookListResponses = responseSchemas({ 200: listResponse(webhookViewSchema) });
export const webhookDetailResponses = responseSchemas({ 200: webhookViewSchema });
export const webhookCreateResponses = responseSchemas({ 201: webhookViewSchema });
export const webhookUpdateResponses = responseSchemas({ 200: webhookViewSchema });

const webhookDeliverySchema = z.looseObject({
  id: z.string(),
  /** Set for an event delivery; a trip delivery has `activityId` instead. */
  eventId: z.string().nullable(),
  activityId: z.string().nullable(),
  status: z.string(),
  statusCode: z.number().nullable(),
  failureReason: z.string().nullable(),
  attemptCount: z.number(),
  nextRetryAt: isoDateTime().nullable(),
  lastAttemptAt: isoDateTime().nullable(),
  createdAt: isoDateTime(),
});

export const webhookDeliveriesResponses = responseSchemas({
  200: cursorResponse(webhookDeliverySchema),
});

export const webhookTestResponses = responseSchemas({
  200: z.looseObject({
    deliveryId: z.string(),
    status: z.string(),
    statusCode: z.number().nullable(),
    failureReason: z.string().nullable(),
  }),
});
