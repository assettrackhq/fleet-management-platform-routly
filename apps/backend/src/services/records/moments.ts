import type { PrismaClient } from '@prisma/client';
import { AnalysisProfileService } from '../analysis-config/AnalysisProfileService.js';
import { olderThan, type TimelineCursor } from './timelineCursor.js';
import type { TimelineItem } from './timelineItem.js';

interface TripWindow {
  vehicleId: string;
  startTime: Date;
  endTime: Date;
}

/**
 * Entries and exits of the `geofence-visit` intervals the calculators write,
 * each kept only when it happened inside the trip. A visit's `partition` is
 * its geofence's id; the lookup is scoped to the organisation.
 */
export async function geofenceMoments(
  prisma: PrismaClient,
  organizationId: string,
  trip: TripWindow
): Promise<TimelineItem[]> {
  const window = { gte: trip.startTime, lte: trip.endTime };
  const rows = await prisma.activity.findMany({
    where: {
      vehicleId: trip.vehicleId,
      type: 'geofence-visit',
      OR: [{ begin: window }, { end: window }],
    },
    orderBy: { begin: 'desc' },
    take: 100,
    select: { id: true, begin: true, end: true, partition: true },
  });
  if (rows.length === 0) return [];

  const geofences = await prisma.geofence.findMany({
    where: { organizationId, id: { in: [...new Set(rows.map((row) => row.partition))] } },
    select: { id: true, name: true },
  });
  const names = new Map(geofences.map((geofence) => [geofence.id, geofence.name]));

  const inside = (at: Date) => at >= trip.startTime && at <= trip.endTime;
  const moments: TimelineItem[] = [];
  for (const row of rows) {
    const name = names.get(row.partition);
    const ends = [
      { moment: 'geofence-enter' as const, at: row.begin, verb: 'Entered' },
      { moment: 'geofence-exit' as const, at: row.end, verb: 'Left' },
    ];
    for (const end of ends) {
      if (!end.at || !inside(end.at)) continue;
      moments.push({
        id: `moment:${end.moment}:${row.id}`,
        kind: 'moment',
        at: end.at.toISOString(),
        actor: null,
        summary: `${end.verb} ${name ?? 'a geofence'}`,
        moment: end.moment,
        ...(name ? { geofenceName: name } : {}),
      });
    }
  }
  return moments;
}

/** One page of the activities a trip overlaps: strictly after `cursor`, newest first. */
interface MomentPage {
  cursor: TimelineCursor | null;
  take: number;
}

/** Scored activities overlapping the trip, whatever the calculators score for this vehicle. */
async function activityMoments(
  prisma: PrismaClient,
  trip: TripWindow,
  page: MomentPage
): Promise<TimelineItem[]> {
  // The scoring calculators decide what counts as a violation for this
  // vehicle, so a hardcoded type list would disagree with the scores.
  const profile = await new AnalysisProfileService(prisma).getProfile(
    'calculators',
    trip.vehicleId
  );
  const scoring = new Set(
    Object.entries((profile.config ?? {}) as Record<string, { scoring?: unknown }>)
      .filter(([, doc]) => doc?.scoring != null)
      .map(([slug]) => slug)
  );
  if (scoring.size === 0) return [];

  const rows = await prisma.activity.findMany({
    where: {
      vehicleId: trip.vehicleId,
      type: { in: [...scoring] },
      begin: { lte: trip.endTime },
      AND: [
        { OR: [{ end: null }, { end: { gte: trip.startTime } }] },
        olderThan(page.cursor, 'moment:activity:', 'begin'),
      ],
    },
    orderBy: [{ begin: 'desc' }, { id: 'desc' }],
    take: page.take,
    select: { id: true, type: true, begin: true, severity: true },
  });
  return rows.map((row) => ({
    id: `moment:activity:${row.id}`,
    kind: 'moment' as const,
    at: row.begin.toISOString(),
    actor: null,
    summary: `${row.type} (${row.severity.toLowerCase()})`,
    moment: 'activity' as const,
    activityType: row.type,
    severity: row.severity,
  }));
}

/**
 * A trip's moments. Activities are paged in SQL by `page`; the start, the end
 * and the geofence crossings are bounded by the trip window and come back
 * whole, for the caller to cut at its cursor.
 */
export async function tripMoments(
  prisma: PrismaClient,
  organizationId: string,
  tripId: string,
  page: MomentPage
): Promise<TimelineItem[]> {
  const row = await prisma.activity.findFirst({
    where: { id: tripId, type: 'trip' },
    select: { begin: true, end: true, vehicleId: true },
  });
  if (!row?.end) return [];
  const trip = { startTime: row.begin, endTime: row.end, vehicleId: row.vehicleId };

  return [
    {
      id: `moment:trip-start:${tripId}`,
      kind: 'moment',
      at: trip.startTime.toISOString(),
      actor: null,
      summary: 'Trip started',
      moment: 'trip-start',
    },
    {
      id: `moment:trip-end:${tripId}`,
      kind: 'moment',
      at: trip.endTime.toISOString(),
      actor: null,
      summary: 'Trip ended',
      moment: 'trip-end',
    },
    ...(await activityMoments(prisma, trip, page)),
    ...(await geofenceMoments(prisma, organizationId, trip)),
  ];
}
