import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import {
  deleteNotification,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './handlers.js';
import {
  documentedNotificationsQuery,
  markAllReadResponses,
  markReadResponses,
  notificationListResponses,
  unreadCountResponses,
} from './schemas.js';

/**
 * Notifications API routes
 */
export default async function notificationRoutes(fastify: FastifyInstance) {
  // Scoped to the signed-in user, which means there has to be one.
  fastify.addHook('preHandler', fastify.requireTenant);

  /**
   * GET /v1/notifications
   * List notifications for current user with pagination and filtering
   */
  fastify.get(
    '/v1/notifications',
    {
      schema: {
        ...requestSchemas({ query: documentedNotificationsQuery }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            limit: {
              type: 'number',
              default: 20,
              description: 'Items per page, 1-100. Default 20.',
            },
            cursor: {
              type: 'string',
              description: 'Opaque nextCursor from the preceding page. Omit for the first.',
            },
            isRead: { type: 'boolean', description: 'true for read only, false for unread only.' },
            type: { type: 'string', description: 'Exact notification type to match.' },
            severity: {
              type: 'string',
              enum: ['INFO', 'WARNING', 'CRITICAL'],
              description: 'Severity to match.',
            },
          },
        },
        operationId: 'listNotifications',
        summary: 'List my notifications',
        description:
          "Returns the authenticated user's notifications, newest first, in keyset pages (default 20, max 100 per page): pass the response's nextCursor as cursor for the next page; nextCursor is null on the last. Optional filters: isRead, type, severity. Grant-restricted USER accounts only see notifications for vehicles they can access, plus notifications with no vehicle. Any authenticated role.",
        tags: ['notifications'],
        response: notificationListResponses.response,
      },
      config: { responseSchemas: notificationListResponses.check },
    },
    (request, reply) => listNotifications(fastify, request, reply)
  );

  /**
   * GET /v1/notifications/unread-count
   * Get count of unread notifications
   */
  fastify.get(
    '/v1/notifications/unread-count',
    {
      schema: {
        operationId: 'getUnreadNotificationCount',
        summary: 'Count unread notifications',
        description:
          "Returns { count } of the authenticated user's unread notifications, respecting the same vehicle access limits as the list. Cheap call for badges. Any authenticated role.",
        tags: ['notifications'],
        response: unreadCountResponses.response,
      },
      config: { responseSchemas: unreadCountResponses.check },
    },
    (request, reply) => getUnreadCount(fastify, request, reply)
  );

  /**
   * PATCH /v1/notifications/:id/read
   * Mark a notification as read
   */
  fastify.patch(
    '/v1/notifications/:id/read',
    {
      schema: {
        operationId: 'markNotificationRead',
        summary: 'Mark notification as read',
        description:
          "Marks one of the caller's notifications as read and returns its id, isRead and readAt. Idempotent: an already-read notification is returned unchanged. 404 if the notification does not exist or belongs to another user. Any authenticated role.",
        tags: ['notifications'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Notification ID (UUID) from listNotifications.' },
          },
          required: ['id'],
        },
        response: markReadResponses.response,
      },
      config: { responseSchemas: markReadResponses.check },
    },
    (request, reply) => markNotificationRead(fastify, request, reply)
  );

  /**
   * POST /v1/notifications/mark-all-read
   * Mark all notifications as read for current user
   */
  fastify.post(
    '/v1/notifications/mark-all-read',
    {
      schema: {
        operationId: 'markAllNotificationsRead',
        summary: 'Mark all notifications as read',
        description:
          'Marks every unread notification of the authenticated user as read and returns how many were updated. Takes no body. Not reversible through the API. Any authenticated role.',
        tags: ['notifications'],
        response: markAllReadResponses.response,
      },
      config: { responseSchemas: markAllReadResponses.check },
    },
    (request, reply) => markAllNotificationsRead(fastify, request, reply)
  );

  /**
   * DELETE /v1/notifications/:id
   * Delete a notification
   */
  fastify.delete(
    '/v1/notifications/:id',
    {
      schema: {
        operationId: 'deleteNotification',
        summary: 'Delete a notification',
        description:
          "Permanently deletes one of the caller's notifications (hard delete, cannot be undone). Returns 204 with no body. 404 if it does not exist or belongs to another user. Any authenticated role.",
        tags: ['notifications'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Notification ID (UUID) from listNotifications.' },
          },
          required: ['id'],
        },
        response: { 204: { description: 'Notification deleted' } },
      },
    },
    (request, reply) => deleteNotification(fastify, request, reply)
  );
}
