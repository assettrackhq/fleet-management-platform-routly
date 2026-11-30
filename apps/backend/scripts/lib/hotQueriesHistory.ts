import type { FastifyInstance } from 'fastify';
import { listAuditEntries } from '../../src/services/audit/entries.js';
import { currentDeviceOf } from '../../src/services/devices/identity.js';
import { journalPageSql } from '../../src/services/events/journal/sql.js';
import { queryFuelEvents } from '../../src/services/fuel/events.js';
import { encodeCursor, olderThan } from '../../src/services/records/timelineCursor.js';
import { WebhookSubscriptionService } from '../../src/services/webhooks/WebhookSubscriptionService.js';
import { type HotQuery, midHistory, page } from './hotQueryTypes.js';

export const HISTORY_HOT_QUERIES: HotQuery[] = [
  {
    // services/events/journal/sql.ts, the union of activities, events and alerts. A deep
    // page: the keyset position from the middle of the history.
    name: 'event journal',
    run: (prisma, { organizationId, from, to }) =>
      prisma.$queryRaw(
        journalPageSql(
          { organizationId, vehicleIds: null },
          { limit: 50 },
          {
            id: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
            at: new Date((from.getTime() + to.getTime()) / 2).toISOString(),
          }
        )
      ),
  },
  {
    // services/alerts/store.ts
    name: 'alerts list',
    run: (prisma, { organizationId, from, to }) =>
      prisma.alert.findMany({
        // A deep page: the keyset cursor from the middle of the history.
        where: { organizationId, ...olderThan(midHistory(from, to), '', 'timestamp') },
        orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
        include: {
          Vehicle: { select: { id: true, name: true, plateNumber: true } },
          Action: { select: { id: true, name: true } },
          deliveries: { select: { channel: true, status: true, error: true } },
        },
        take: 51,
      }),
  },
  {
    // services/webhooks/WebhookSubscriptionService.ts: the first page of a delivery log
    name: 'webhook deliveries',
    run: (prisma, { organizationId, subscriptionId }) =>
      new WebhookSubscriptionService(prisma).listDeliveries(organizationId, subscriptionId, {
        limit: 50,
      }),
  },
  {
    // The same list, a deep page: the keyset cursor from the middle of the history.
    name: 'webhook deliveries (deep page)',
    run: (prisma, { organizationId, subscriptionId, from, to }) =>
      new WebhookSubscriptionService(prisma).listDeliveries(organizationId, subscriptionId, {
        limit: 50,
        cursor: encodeCursor(midHistory(from, to)),
      }),
  },
  {
    // services/notifications/inbox.ts
    name: 'notifications',
    run: (prisma, { userId }) =>
      Promise.all([
        prisma.notification.count({ where: { userId } }),
        prisma.notification.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          ...page,
        }),
      ]),
  },
  {
    // services/audit/entries.ts: the organisation's side of the read, first page
    name: 'audit log',
    run: (prisma, { organizationId }) =>
      listAuditEntries({ prisma } as unknown as FastifyInstance, organizationId, { limit: 50 }),
  },
  {
    // The same read from the middle of the history: its plan must match page 1.
    name: 'audit log, deep page',
    run: (prisma, { organizationId, from, to }) =>
      listAuditEntries({ prisma } as unknown as FastifyInstance, organizationId, {
        limit: 50,
        cursor: encodeCursor(midHistory(from, to)),
      }),
  },
  {
    name: 'report fuel query',
    run: (prisma, { organizationId, from, to }) =>
      queryFuelEvents(prisma, { from, to, organizationId }, { page: 1, limit: 50 }),
  },
  {
    // services/ingest/deviceIndex.ts, without the sensor and fuel lookups
    name: 'device index',
    run: (prisma) =>
      prisma.vehicle.findMany({
        where: { archivedAt: null },
        select: {
          id: true,
          organizationId: true,
          ...currentDeviceOf({ providerDeviceId: true, provider: true, ident: true }),
          fuelTankVolume: true,
          initialMileage: true,
          speedLimit: true,
          assetClass: true,
        },
      }),
  },
];
