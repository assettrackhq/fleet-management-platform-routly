import type { Prisma } from '@prisma/client';
import type { NotificationsQueryParams } from '@routly/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { cursorOf, keysetPage } from '../keyset.js';
import { olderThan } from '../records/timelineCursor.js';

/**
 * RBAC: restrict notifications to those tied to a vehicle in the caller's
 * accessible set (or with no vehicle attached, which are general/account
 * notifications). Undefined when unrestricted.
 */
async function accessibleNotificationFilter(
  fastify: FastifyInstance,
  request: FastifyRequest
): Promise<Prisma.NotificationWhereInput | undefined> {
  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (accessibleIds === null) return undefined;
  return { OR: [{ vehicleId: null }, { vehicleId: { in: accessibleIds } }] };
}

/** One page of a user's notifications, newest first, with the vehicles they name. */
export async function listInbox(
  fastify: FastifyInstance,
  request: FastifyRequest,
  userId: string,
  query: NotificationsQueryParams
) {
  const { limit, cursor, isRead, type, severity } = query;
  const rbacFilter = await accessibleNotificationFilter(fastify, request);
  const rows = await fastify.prisma.notification.findMany({
    where: {
      userId,
      ...(isRead === undefined ? {} : { isRead }),
      ...(type ? { type } : {}),
      ...(severity ? { severity } : {}),
      AND: [...(rbacFilter ? [rbacFilter] : []), olderThan(cursorOf(cursor), '', 'createdAt')],
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  const { data: notifications, nextCursor } = keysetPage(rows, limit, (row) => row.createdAt);

  const vehicleIds = [
    ...new Set(notifications.filter((n) => n.vehicleId).map((n) => n.vehicleId as string)),
  ];
  const vehicles =
    vehicleIds.length > 0
      ? await fastify.prisma.vehicle.findMany({
          where: { id: { in: vehicleIds } },
          select: { id: true, name: true, plateNumber: true },
        })
      : [];
  return { notifications, nextCursor, vehicleMap: new Map(vehicles.map((v) => [v.id, v])) };
}

export async function countUnread(
  fastify: FastifyInstance,
  request: FastifyRequest,
  userId: string
): Promise<number> {
  const where: Prisma.NotificationWhereInput = { userId, isRead: false };
  const rbacFilter = await accessibleNotificationFilter(fastify, request);
  if (rbacFilter) Object.assign(where, rbacFilter);
  return fastify.prisma.notification.count({ where });
}

/** The notification, only if it is the user's own. */
export async function findOwnNotification(fastify: FastifyInstance, id: string, userId: string) {
  const notification = await fastify.prisma.notification.findFirst({ where: { id, userId } });
  return notification;
}

/** The primary key is `(id, createdAt)`: the table is partitioned by month on the second. */
export function markRead(fastify: FastifyInstance, notification: { id: string; createdAt: Date }) {
  return fastify.prisma.notification.update({
    where: { id_createdAt: { id: notification.id, createdAt: notification.createdAt } },
    data: { isRead: true, readAt: new Date() },
  });
}

export async function markAllRead(fastify: FastifyInstance, userId: string): Promise<number> {
  const result = await fastify.prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return result.count;
}

export async function deleteNotification(
  fastify: FastifyInstance,
  notification: { id: string; createdAt: Date }
): Promise<void> {
  await fastify.prisma.notification.delete({
    where: { id_createdAt: { id: notification.id, createdAt: notification.createdAt } },
  });
}
