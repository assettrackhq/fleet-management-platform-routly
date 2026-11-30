import { z } from 'zod';
import { isoDateTime, paginatedResponse, responseSchemas } from '../../lib/openapi/response.js';
import { idParam as makeIdParam } from '../../schemas/common.js';

/** Only the human half is writable; the derived half belongs to the engine. */
export const enrichBody = z.object({
  category: z
    .string()
    .max(80)
    .nullish()
    .describe('Your own category label, up to 80 characters. null clears it.'),
  comment: z
    .string()
    .max(2000)
    .nullish()
    .describe('Free-text comment, up to 2000 characters. null clears it.'),
  tags: z
    .array(z.string().max(40))
    .max(20)
    .optional()
    .describe('Replaces the tags: up to 20, each up to 40 characters.'),
  driverId: z
    .string()
    .uuid()
    .nullish()
    .describe('Driver ID (UUID) to attribute the activity to. null removes the driver.'),
});

export const idParam = makeIdParam('Activity ID (UUID), from the activity list.');

/**
 * Response schemas for the activity routes.
 */
const activityItemSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  driverId: z.string().nullable().optional(),
  type: z.string(),
  begin: isoDateTime(),
  end: isoDateTime().nullable(),
  metrics: z.record(z.string(), z.unknown()),
  partition: z.string(),
  category: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
  tags: z.array(z.string()),
  severity: z.string().optional(),
  Driver: z.looseObject({ id: z.string(), name: z.string() }).nullable().optional(),
  Vehicle: z
    .looseObject({
      id: z.string(),
      name: z.string(),
      plateNumber: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  expenses: z.array(z.looseObject({})).optional(),
  createdAt: isoDateTime().optional(),
  updatedAt: isoDateTime().optional(),
});

export const activityListResponses = responseSchemas({
  200: paginatedResponse(activityItemSchema),
});

export const activitySummaryResponses = responseSchemas({
  200: z.looseObject({
    data: z.array(
      z.looseObject({
        type: z.string(),
        count: z.number(),
        totalSeconds: z.number(),
        open: z.number(),
      })
    ),
    total: z.number(),
  }),
});

export const activityUpdateResponses = responseSchemas({ 200: activityItemSchema });

export const activityDetailResponses = responseSchemas({ 200: activityItemSchema });

export const QUERY_PROPERTIES = {
  vehicleId: { type: 'string', description: 'Only activities of this vehicle (ID).' },
  groupId: {
    type: 'string',
    description: 'Only activities of vehicles in this group (ID) or any of its subgroups.',
  },
  driverId: { type: 'string', description: 'Only activities attributed to this driver (ID).' },
  types: {
    type: 'string',
    description:
      'Only these activity types: comma-separated slugs, for example trip,idle. Default all.',
  },
  severity: {
    type: 'string',
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    description: 'Only activities of this severity (violations carry one).',
  },
  active: {
    type: 'boolean',
    description: 'true: only intervals still open; false: only closed ones. Default both.',
  },
  geofenceId: {
    type: 'string',
    description: 'Only activities that reference this geofence (ID), such as visits and dwells.',
  },
  metric: {
    type: 'string',
    description:
      'Comparisons on activity counters: comma-separated counter:operator:number, with operator gt, gte, lt, lte or eq, for example distance:gte:50,duration:lt:600. All must hold.',
  },
  from: {
    type: 'string',
    description: 'Activities that end at or after this instant (ISO 8601 UTC), open ones included.',
  },
  to: {
    type: 'string',
    description: 'Activities that begin at or before this instant (ISO 8601 UTC).',
  },
  page: { type: 'number', default: 1, description: 'Page number, 1-based. Default 1.' },
  limit: {
    type: 'number',
    default: 100,
    description: 'Activities per page, 1-500. Default 100.',
  },
} as const;
