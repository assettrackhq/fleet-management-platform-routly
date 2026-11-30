import type { PrismaClient } from '@prisma/client';
import { isPointInGeofence } from 'fleet-telematics-analytics';
import type { ReportConfig } from './types.js';

type EventRow = { lat: number | null; lon: number | null };

/**
 * Narrows events to those inside (or outside) the given geofences.
 *
 * "Inside this zone" is a geometric question, and the database stores the
 * event's coordinates rather than the zones it fell in, so it is answered
 * here. An event with no position cannot be shown to be inside anything, and
 * is therefore outside — which is the answer that keeps the two modes
 * complementary rather than both dropping it.
 *
 * Returns the input untouched when no geofence was asked for, so the common
 * report pays for nothing.
 */
export async function filterByGeofence<T extends EventRow>(
  prisma: PrismaClient,
  events: T[],
  config: Pick<ReportConfig, 'geofenceIds' | 'geofenceMode' | 'organizationId'>
): Promise<T[]> {
  const { geofenceIds, geofenceMode = 'inside', organizationId } = config;
  if (!geofenceIds || geofenceIds.length === 0) return events;

  const geofences = await prisma.geofence.findMany({
    // SECURITY: org-scoped, so naming a geofence id cannot reach another tenant.
    where: { id: { in: geofenceIds }, ...(organizationId && { organizationId }) },
    select: {
      id: true,
      type: true,
      geometry: true,
      centerLat: true,
      centerLon: true,
      radius: true,
    },
  });

  if (geofences.length === 0) return geofenceMode === 'inside' ? [] : events;

  return events.filter((event) => {
    const inside =
      event.lat !== null &&
      event.lon !== null &&
      geofences.some((geofence) => isPointInGeofence(event.lat!, event.lon!, geofence));
    return geofenceMode === 'inside' ? inside : !inside;
  });
}
