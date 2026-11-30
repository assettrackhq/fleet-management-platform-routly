import type { Prisma, PrismaClient } from '@prisma/client';
import { currentDriverOf, withCurrentDriver, withDriverIn } from '../drivers/currentDriver.js';
import { tripEndOf } from '../trips/tripEnd.js';
import { TRIP_WHERE } from '../trips/tripShape.js';
import { filterByGeofence } from './eventsGeofence.js';
import { mapSlugToEventTypes } from './eventTypes.js';
import type { EventsReport, EventsReportRow, ReportConfig } from './types.js';

/**
 * Generate events report - returns detailed list of events
 */
export async function generateEventsReport(
  prisma: PrismaClient,
  config: ReportConfig
): Promise<EventsReport> {
  const {
    eventTypes,
    from,
    to,
    vehicleIds,
    groupIds,
    driverIds,
    geofenceIds,
    geofenceMode = 'inside',
    organizationId,
  } = config;

  // SECURITY: a grant-restricted caller with ZERO accessible vehicles must get
  // an empty report — never an unfiltered (whole-org) query.
  if (config.restrictedToEmptyScope || !config.organizationId) {
    return {
      type: 'EVENTS',
      config,
      rows: [],
      totalCount: 0,
      generatedAt: new Date(),
    };
  }

  // Build vehicle filter first to get valid vehicle IDs
  // SECURITY: Always filter by organizationId to prevent cross-tenant access
  const vehicleWhere: Prisma.VehicleWhereInput = {
    archivedAt: null,
    ...(organizationId && { organizationId }),
  };
  if (vehicleIds && vehicleIds.length > 0) {
    vehicleWhere.id = { in: vehicleIds };
  }
  if (groupIds && groupIds.length > 0) {
    vehicleWhere.groupId = { in: groupIds };
  }
  if (driverIds && driverIds.length > 0) {
    Object.assign(vehicleWhere, withDriverIn(driverIds));
  }

  const vehicles = await prisma.vehicle
    .findMany({
      where: vehicleWhere,
      include: currentDriverOf({ id: true, name: true }),
    })
    .then((rows) => rows.map(withCurrentDriver));

  if (vehicles.length === 0) {
    return {
      type: 'EVENTS',
      config,
      rows: [],
      totalCount: 0,
      generatedAt: new Date(),
    };
  }

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const vehicleIdsFilter = vehicles.map((v) => v.id);

  // Build event filter
  const eventWhere: Prisma.EventWhereInput = {
    timestamp: { gte: from, lte: to },
  };

  // A trip is an activity, not an event row, but the report still lists it as
  // the TRIP_END it stands for: when every type is wanted, or that one.
  let withTrips = true;
  if (eventTypes.length > 0) {
    // Map UI slugs to actual Event.type database values
    // Duration-based events: trip → TRIP_END, speeding → SPEEDING_END, etc.
    // Instant events: harsh_braking → HARSH_BRAKING, fuel_fill → FUEL_FILL, etc.
    const normalizedTypes = eventTypes.flatMap(mapSlugToEventTypes);
    eventWhere.type = { in: normalizedTypes };
    withTrips = normalizedTypes.includes('TRIP_END');
  }

  if (vehicleIdsFilter.length > 0) {
    eventWhere.vehicleId = { in: vehicleIdsFilter };
  }
  const tripWhere: Prisma.ActivityWhereInput = {
    ...TRIP_WHERE,
    end: { gte: from, lte: to },
    vehicleId: { in: vehicleIdsFilter },
  };

  // Get total count
  const tripCount = withTrips ? await prisma.activity.count({ where: tripWhere }) : 0;
  const matchedCount = (await prisma.event.count({ where: eventWhere })) + tripCount;

  // Maximum events to fetch for export (prevents memory issues)
  const MAX_EVENTS = 10000;
  const limited = matchedCount > MAX_EVENTS;

  // Fetch events with pagination (max 10000 for export)
  const stored = await prisma.event.findMany({
    where: eventWhere,
    orderBy: { timestamp: 'desc' },
    take: MAX_EVENTS,
  });
  const trips = withTrips
    ? (
        await prisma.activity.findMany({
          where: tripWhere,
          orderBy: { end: 'desc' },
          take: MAX_EVENTS,
        })
      ).map(tripEndOf)
    : [];
  const events = [
    ...stored.map((event) => ({ ...event, data: event.data as Record<string, unknown> })),
    ...trips.map((trip) => ({ ...trip, endTimestamp: null })),
  ]
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, MAX_EVENTS);

  const geofenced = await filterByGeofence(prisma, events, {
    geofenceIds,
    geofenceMode,
    organizationId,
  });
  // totalCount stays the database match count — exact unless the fetch was
  // truncated. The geofence filter runs over the fetched slice (geometry is
  // not indexable SQL-side), so when it applies, filteredCount says what it
  // kept and the warning names both numbers instead of presenting the slice
  // as the total. Keyed off the request rather than the outcome: a zone that
  // happens to keep every row still filtered, and the count is still news.
  const geofenceApplied = (geofenceIds?.length ?? 0) > 0;
  const totalCount = matchedCount;

  // Transform events to report rows
  const rows: EventsReportRow[] = geofenced.map((event) => {
    const vehicle = vehicleMap.get(event.vehicleId);
    const data = event.data;

    // Calculate duration if endTimestamp exists, otherwise use stored duration (already in seconds)
    let duration: number | undefined;
    if (event.endTimestamp) {
      duration = Math.round((event.endTimestamp.getTime() - event.timestamp.getTime()) / 1000);
    } else if (typeof data.duration === 'number') {
      duration = data.duration; // Already in seconds
    }

    return {
      id: event.id,
      vehicleId: event.vehicleId,
      vehicleName: vehicle?.name || 'Unknown',
      plateNumber: vehicle?.plateNumber || 'Unknown',
      driverName: vehicle?.driver?.name,
      eventType: event.type,
      timestamp: event.timestamp,
      endTimestamp: event.endTimestamp ?? undefined,
      duration,
      lat: event.lat ?? undefined,
      lon: event.lon ?? undefined,
      data,
    };
  });

  return {
    type: 'EVENTS',
    config,
    rows,
    totalCount,
    generatedAt: new Date(),
    // Warn if results were truncated
    ...(limited && {
      warning: geofenceApplied
        ? `Results limited to ${MAX_EVENTS} events of ${totalCount} matching; ${geofenced.length} in zone`
        : `Results limited to ${MAX_EVENTS} events. Total matching: ${totalCount}`,
      limited: true,
    }),
    ...(geofenceApplied ? { filteredCount: geofenced.length } : {}),
  };
}
