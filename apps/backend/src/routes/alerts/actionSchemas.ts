import { patchOf } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, listResponse, responseSchemas } from '../../lib/openapi/response.js';

const severitySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const actionBody = z.object({
  eventTypeId: z.string().min(1).describe('The event type this action belongs to.'),
  name: z.string().min(1).max(120).describe('Action name, 1-120 characters.'),
  trigger: z
    .enum(['START', 'END', 'BOTH'])
    .default('START')
    .describe(
      'When the action fires: START (the event, or the opening of an interval), END or BOTH. Defaults to START.'
    ),
  messageTemplate: z
    .string()
    .max(500)
    .nullish()
    .describe(
      'Alert text with {unit}, {driver}, {value}, {location}, {time} and {event} placeholders. Null keeps the generated sentence.'
    ),
  severity: severitySchema
    .nullish()
    .describe(
      'Severity given to alerts from this action: LOW, MEDIUM, HIGH or CRITICAL. Null uses the event default.'
    ),
  vehicleIds: z
    .array(z.string().uuid())
    .default([])
    .describe(
      'Vehicle IDs the action applies to. With groupIds empty too, the action applies to the whole fleet.'
    ),
  groupIds: z
    .array(z.string().uuid())
    .default([])
    .describe(
      'Vehicle group IDs the action applies to. Matches a vehicle in either vehicleIds or groupIds.'
    ),
  geofenceIds: z
    .array(z.string().uuid())
    .default([])
    .describe('Geofence IDs the action is tied to. Must belong to the organization.'),
  notifyInApp: z.boolean().default(true).describe('Deliver in the in-app feed. Defaults to true.'),
  notifyEmail: z.boolean().default(false).describe('Deliver by email. Defaults to false.'),
  notifyWebhook: z.boolean().default(false).describe('Deliver to the webhooks. Defaults to false.'),
  notifyPush: z
    .boolean()
    .default(false)
    .describe('Deliver as a push notification. Defaults to false.'),
  /** Zero disables suppression; a day is as long as it is ever worth holding. */
  dedupeWindowSec: z
    .number()
    .int()
    .min(0)
    .max(86_400)
    .default(300)
    .describe(
      'Seconds during which repeat events for the same vehicle are suppressed, 0-86400. 0 disables suppression. Defaults to 300.'
    ),
  isEnabled: z.boolean().default(true).describe('Whether the action is active. Defaults to true.'),
});

/** The event type is fixed at creation: moving an action would rewrite two timelines. */
export const actionUpdateBody = patchOf(actionBody.omit({ eventTypeId: true }));
export const actionIdParam = z.object({ id: z.string().uuid().describe('Event action ID.') });
export const actionListQuery = z.object({
  eventTypeId: z.string().min(1).optional().describe('Only the actions of this event type.'),
});

const actionSchema = z.looseObject({
  id: z.string(),
  eventTypeId: z.string(),
  name: z.string(),
  trigger: z.enum(['START', 'END', 'BOTH']),
  messageTemplate: z.string().nullable(),
  severity: severitySchema.nullable(),
  vehicleIds: z.array(z.string()),
  groupIds: z.array(z.string()),
  geofenceIds: z.array(z.string()),
  notifyInApp: z.boolean(),
  notifyEmail: z.boolean(),
  notifyWebhook: z.boolean(),
  notifyPush: z.boolean(),
  dedupeWindowSec: z.number(),
  isEnabled: z.boolean(),
  createdAt: isoDateTime().optional(),
  updatedAt: isoDateTime().optional(),
});

export const actionListResponses = responseSchemas({ 200: listResponse(actionSchema) });
export const actionCreateResponses = responseSchemas({ 201: actionSchema });
export const actionUpdateResponses = responseSchemas({ 200: actionSchema });
