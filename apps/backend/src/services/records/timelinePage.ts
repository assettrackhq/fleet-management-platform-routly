import type { PrismaClient } from '@prisma/client';
import { tripMoments } from './moments.js';
import type { RecordType } from './targets.js';
import { compareItems, decodeCursor, encodeCursor, isOlder } from './timelineCursor.js';
import type { TimelineItem } from './timelineItem.js';
import { runItems } from './timelineRuns.js';
import { changeItems, noteItems } from './timelineSources.js';

const LIFECYCLE_SUMMARY: Record<RecordType, string> = {
  trip: 'Trip recorded',
  activity: 'Activity detected',
  event: 'Event recorded',
  'fuel-event': 'Fuel event recorded',
  'maintenance-record': 'Maintenance record created',
  vehicle: 'Vehicle added',
  driver: 'Driver added',
  'report-template': 'Report template created',
  'event-type': 'Event type created',
};

async function createdAtOf(
  prisma: PrismaClient,
  type: RecordType,
  id: string
): Promise<string | null> {
  switch (type) {
    case 'trip': {
      const row = await prisma.activity.findFirst({
        where: { id, type: 'trip' },
        select: { createdAt: true },
      });
      return row?.createdAt.toISOString() ?? null;
    }
    case 'activity': {
      const row = await prisma.activity.findUnique({
        where: { id },
        select: { createdAt: true },
      });
      return row?.createdAt.toISOString() ?? null;
    }
    case 'event':
    case 'fuel-event': {
      const row = await prisma.event.findFirst({
        where: { id },
        select: { createdAt: true },
      });
      return row?.createdAt.toISOString() ?? null;
    }
    case 'maintenance-record': {
      const row = await prisma.maintenanceRecord.findUnique({
        where: { id },
        select: { createdAt: true },
      });
      return row?.createdAt.toISOString() ?? null;
    }
    case 'vehicle': {
      const row = await prisma.vehicle.findUnique({
        where: { id },
        select: { createdAt: true },
      });
      return row?.createdAt.toISOString() ?? null;
    }
    case 'event-type': {
      const row = await prisma.eventTypeConfig.findUnique({
        where: { id },
        select: { createdAt: true },
      });
      return row?.createdAt.toISOString() ?? null;
    }
    case 'report-template': {
      const row = await prisma.reportTemplate.findUnique({
        where: { id },
        select: { createdAt: true },
      });
      return row?.createdAt.toISOString() ?? null;
    }
    case 'driver': {
      const row = await prisma.driver.findUnique({
        where: { id },
        select: { createdAt: true },
      });
      return row?.createdAt.toISOString() ?? null;
    }
  }
}

interface TimelineQuery {
  limit: number;
  cursor?: string;
  kind?: TimelineItem['kind'];
}

/**
 * Changes, notes and activities are unbounded, so each is paged in SQL past
 * the cursor and asked for `limit + 1` rows; the merge keeps `limit`, and the
 * last item kept is the cursor that resumes all of them. The creation and the
 * trip's start, end and geofence crossings are few and cut in memory.
 */
export async function readTimeline(
  prisma: PrismaClient,
  organizationId: string,
  type: RecordType,
  id: string,
  { limit, cursor, kind }: TimelineQuery
): Promise<{ data: TimelineItem[]; nextCursor: string | null }> {
  const after = decodeCursor(cursor);
  const page = { organizationId, type, id, cursor: after, take: limit + 1 };
  const wants = (k: TimelineItem['kind']) => !kind || kind === k;

  const items: TimelineItem[] = [];
  const createdAt = wants('lifecycle') ? await createdAtOf(prisma, type, id) : null;
  if (createdAt) {
    items.push({
      id: `lifecycle:${type}:${id}`,
      kind: 'lifecycle',
      at: createdAt,
      actor: { type: 'SYSTEM', name: null },
      summary: LIFECYCLE_SUMMARY[type],
    });
  }
  if (type === 'trip' && wants('moment')) {
    items.push(...(await tripMoments(prisma, organizationId, id, page)));
  }
  if (type === 'report-template' && wants('runs')) items.push(...(await runItems(prisma, page)));
  if (wants('change')) items.push(...(await changeItems(prisma, page)));
  if (wants('note')) items.push(...(await noteItems(prisma, page)));

  const merged = items.filter((item) => isOlder(item, after)).sort(compareItems);
  const slice = merged.slice(0, limit);
  const last = slice[slice.length - 1];
  const nextCursor = last && merged.length > limit ? encodeCursor(last) : null;

  return { data: slice, nextCursor };
}
