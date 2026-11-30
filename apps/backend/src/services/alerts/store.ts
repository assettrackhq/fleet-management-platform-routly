import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { cursorOf, keysetPage } from '../keyset.js';
import { olderThan } from '../records/timelineCursor.js';
import { type AlertListQuery, alertRefine, alertScope } from './where.js';

export async function listAlertsPage(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  query: AlertListQuery & { cursor?: string; limit: number }
) {
  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  const scope = alertScope(organizationId, query, accessibleIds);
  const refine = alertRefine(query);
  const where = { ...scope, AND: [...refine, olderThan(cursorOf(query.cursor), '', 'timestamp')] };
  // The counts beside Open and Resolved answer for the same filters, so
  // the side not on screen is not labelled with the whole fleet's total.
  const { status: _status, ...unstatused } = scope;

  const [rows, counts, severities, types] = await Promise.all([
    fastify.prisma.alert.findMany({
      where,
      orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      include: {
        Vehicle: { select: { id: true, name: true, plateNumber: true } },
        Action: { select: { id: true, name: true } },
        deliveries: { select: { channel: true, status: true, error: true } },
      },
    }),
    // The tab counts, from the same filters minus the status — otherwise
    // selecting "acknowledged" would show every other tab as empty.
    fastify.prisma.alert.groupBy({
      by: ['status'],
      where: { ...unstatused, AND: refine },
      _count: true,
    }),
    fastify.prisma.alert.groupBy({ by: ['severity'], where: scope, _count: true }),
    fastify.prisma.alert.groupBy({ by: ['type'], where: scope, _count: true }),
  ]);

  const { data: alerts, nextCursor } = keysetPage(rows, query.limit, (row) => row.timestamp);

  // Who acknowledged it, by name: the column holds a user id, and "seen by
  // cm1x9…" tells the next dispatcher nothing.
  const userIds = [
    ...new Set(alerts.map((alert) => alert.acknowledgedBy).filter((id) => id !== null)),
  ];
  const users = userIds.length
    ? await fastify.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, email: true },
      })
    : [];
  const acknowledgerNames = new Map(users.map((user) => [user.id, user.name ?? user.email]));

  return { alerts, nextCursor, counts, severities, types, acknowledgerNames };
}

/** Moves an alert forward for everyone; null when it is missing or outside the caller's vehicle access. */
export async function advanceAlertStatus(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  id: string,
  status: 'ACKNOWLEDGED' | 'RESOLVED'
) {
  const alert = await fastify.prisma.alert.findFirst({ where: { id, organizationId } });
  if (!alert) return null;

  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (accessibleIds !== null && !accessibleIds.includes(alert.vehicleId)) return null;

  const userId = request.userId ?? null;
  const now = new Date();

  // Resolving an alert nobody acknowledged still records who picked it up:
  // going straight to resolved is the common case for something that fixed
  // itself, and "resolved by nobody" is not a useful audit line.
  return fastify.prisma.alert.update({
    where: { id },
    data:
      status === 'ACKNOWLEDGED'
        ? { status, acknowledgedAt: now, acknowledgedBy: userId }
        : {
            status,
            resolvedAt: now,
            resolvedBy: userId,
            ...(alert.acknowledgedAt ? {} : { acknowledgedAt: now, acknowledgedBy: userId }),
          },
  });
}
