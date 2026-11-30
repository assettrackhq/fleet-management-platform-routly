import { NotificationSeveritySchema, NotificationsQueryParamsSchema } from '@routly/shared';
import { z } from 'zod';
import { cursorResponse, isoDateTime, responseSchemas } from '../../lib/openapi/response.js';

export const notificationIdParam = z.object({
  id: z.string().uuid(),
});

const query = NotificationsQueryParamsSchema.shape;

/**
 * The list query with a description on every field. Documentation only: the
 * handler still parses the shared `NotificationsQueryParamsSchema`.
 */
export const documentedNotificationsQuery = NotificationsQueryParamsSchema.extend({
  limit: query.limit.describe('Items per page, 1-100. Default 20.'),
  cursor: query.cursor.describe('Opaque nextCursor from the preceding page. Omit for the first.'),
  isRead: query.isRead.describe(
    'Filter by read state: true for read only, false for unread only. Omit for both.'
  ),
  type: query.type.describe('Filter by notification type string, exact match.'),
  severity: query.severity.describe('Filter by severity: INFO, WARNING or CRITICAL.'),
});

/**
 * Response schemas for the 5 notifications operations (see
 * `lib/openapi/response.ts` for the mechanism).
 *
 * Severity reuses the shared enum; the item itself is declared here because
 * the shared `NotificationSchema` carries a `userId` this list never sends
 * (it is scoped to the caller) and cuid refinements the runtime check does
 * not need. Every field the frontend reads
 * (`apps/frontend/src/lib/api/notifications.ts`) is listed.
 */

const notificationItemSchema = z.looseObject({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  severity: NotificationSeveritySchema,
  vehicleId: z.string().nullable(),
  vehicle: z
    .looseObject({
      id: z.string(),
      name: z.string(),
      plateNumber: z.string(),
    })
    .nullable(),
  eventId: z.string().nullable(),
  data: z.record(z.string(), z.unknown()).nullable(),
  isRead: z.boolean(),
  readAt: isoDateTime().nullable(),
  createdAt: isoDateTime(),
});

export const notificationListResponses = responseSchemas({
  200: cursorResponse(notificationItemSchema),
});

export const unreadCountResponses = responseSchemas({
  200: z.looseObject({ count: z.number() }),
});

export const markReadResponses = responseSchemas({
  200: z.looseObject({
    id: z.string(),
    isRead: z.boolean(),
    readAt: isoDateTime().nullable(),
  }),
});

export const markAllReadResponses = responseSchemas({
  200: z.looseObject({ updated: z.number(), message: z.string() }),
});
