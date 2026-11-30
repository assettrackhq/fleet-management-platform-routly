/**
 * The activities, events, alerts and note the events journal tests read. The
 * organisations, vehicles and geofence they hang on come from the fixture.
 */

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

const at = (iso: string) => new Date(iso);

interface Seeded {
  orgId: string;
  otherOrgId: string;
  truckId: string;
  vanId: string;
  foreignId: string;
  depotId: string;
}

export async function seedJournalRows(
  prisma: PrismaClient,
  { orgId, otherOrgId, truckId, vanId, foreignId, depotId }: Seeded
) {
  const activity = (data: Parameters<typeof prisma.activity.create>[0]['data']) =>
    prisma.activity.create({ data }).then((row) => row.id);
  const ids: Record<string, string> = {
    parking: await activity({
      organizationId: orgId,
      vehicleId: truckId,
      type: 'parking',
      begin: at('2026-09-01T06:00:00Z'),
      end: at('2026-09-01T08:00:00Z'),
    }),
    visit: await activity({
      organizationId: orgId,
      vehicleId: truckId,
      type: 'geofence-visit',
      partition: depotId,
      begin: at('2026-09-01T09:00:00Z'),
      end: at('2026-09-01T09:30:00Z'),
      metrics: { geofenceId: depotId, duration: 1800 },
    }),
    trip: await activity({
      organizationId: orgId,
      vehicleId: truckId,
      type: 'trip',
      begin: at('2026-09-01T08:00:00Z'),
      end: at('2026-09-01T09:00:00Z'),
    }),
    // Still running.
    idle: await activity({
      organizationId: orgId,
      vehicleId: vanId,
      type: 'idle',
      severity: 'MEDIUM',
      begin: at('2026-09-01T10:00:00Z'),
    }),
    foreign: await activity({
      organizationId: otherOrgId,
      vehicleId: foreignId,
      type: 'parking',
      begin: at('2026-09-01T07:00:00Z'),
      end: at('2026-09-01T07:30:00Z'),
    }),
  };

  const event = (vehicleId: string, type: string, timestamp: string) =>
    prisma.event
      .create({ data: { organizationId: orgId, vehicleId, type, timestamp: at(timestamp) } })
      .then((row) => row.id);
  ids.brake = await event(vanId, 'HARSH_BRAKING', '2026-09-01T07:15:00Z');
  // The edge of the open idle: the interval tells it already. A configured
  // stateful type's event is hidden the same way (statefulEventJournal).
  ids.idleEdge = await event(vanId, 'IDLE_START', '2026-09-01T10:00:00Z');
  // Raised an alert below, which is the row that stands for it.
  ids.raised = await event(truckId, 'OVERSPEED', '2026-09-01T11:00:00Z');

  const alert = (
    source: { eventId: string } | { activityId: string },
    status: 'NEW' | 'RESOLVED',
    timestamp: string
  ) =>
    prisma.alert
      .create({
        data: {
          organizationId: orgId,
          vehicleId: truckId,
          ...source,
          type: 'OVERSPEED',
          severity: 'HIGH',
          title: 'Overspeed',
          message: 'Over the limit',
          status,
          dedupeKey: `journal-${timestamp}`,
          dedupeUntil: at(timestamp),
          timestamp: at(timestamp),
          resolvedAt: status === 'RESOLVED' ? at('2026-09-01T12:30:00Z') : null,
        },
      })
      .then((row) => row.id);
  ids.alertOpen = await alert({ eventId: ids.raised }, 'NEW', '2026-09-01T11:00:00Z');
  ids.tripOf = randomUUID();
  ids.alertDone = await alert({ activityId: ids.tripOf }, 'RESOLVED', '2026-09-01T12:00:00Z');

  await prisma.recordNote.create({
    data: {
      organizationId: orgId,
      targetType: 'ACTIVITY',
      targetId: ids.parking,
      authorId: 'system',
      authorName: 'Test',
      body: 'Overnight at the yard',
    },
  });
  return ids;
}
