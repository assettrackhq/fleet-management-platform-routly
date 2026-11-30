import { NotificationsQueryParamsSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  countUnread,
  findOwnNotification,
  listInbox,
  markAllRead,
  markRead,
  deleteNotification as removeNotification,
} from '../../services/notifications/inbox.js';
import { notFound, unauthorized } from '../../utils/httpErrors.js';
import { notificationIdParam } from './schemas.js';

function getUserId(request: FastifyRequest): string {
  const userId = request.userId;
  if (!userId) {
    unauthorized('User not authenticated');
  }
  return userId;
}

export async function listNotifications(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const userId = getUserId(request);
  const query = NotificationsQueryParamsSchema.parse(request.query);
  const { notifications, nextCursor, vehicleMap } = await listInbox(
    fastify,
    request,
    userId,
    query
  );

  const data = notifications.map((notification) => ({
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    severity: notification.severity,
    vehicleId: notification.vehicleId,
    vehicle: notification.vehicleId ? (vehicleMap.get(notification.vehicleId) ?? null) : null,
    eventId: notification.eventId,
    data: notification.data,
    isRead: notification.isRead,
    readAt: notification.readAt?.toISOString() ?? null,
    createdAt: notification.createdAt.toISOString(),
  }));

  return reply.send({ data, nextCursor });
}

export async function getUnreadCount(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const userId = getUserId(request);

  const count = await countUnread(fastify, request, userId);

  return reply.send({ count });
}

export async function markNotificationRead(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const userId = getUserId(request);
  const { id } = notificationIdParam.parse(request.params);

  const notification = await findOwnNotification(fastify, id, userId);
  if (!notification) notFound('Notification not found');

  if (notification.isRead) {
    return reply.send({
      id: notification.id,
      isRead: notification.isRead,
      readAt: notification.readAt?.toISOString() ?? null,
    });
  }

  const updated = await markRead(fastify, notification);

  return reply.send({
    id: updated.id,
    isRead: updated.isRead,
    readAt: updated.readAt?.toISOString() ?? null,
  });
}

export async function markAllNotificationsRead(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const userId = getUserId(request);

  const updatedCount = await markAllRead(fastify, userId);

  return reply.send({
    updated: updatedCount,
    message: `Marked ${updatedCount} notifications as read`,
  });
}

export async function deleteNotification(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const userId = getUserId(request);
  const { id } = notificationIdParam.parse(request.params);

  const notification = await findOwnNotification(fastify, id, userId);
  if (!notification) notFound('Notification not found');

  await removeNotification(fastify, notification);

  return reply.code(204).send();
}
