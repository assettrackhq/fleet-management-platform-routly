import type { GeofenceEventWithVehicle, UpdateGeofenceInput, Visit } from './types.js';

// Re-export types for convenience
export * from './types.js';

/**
 * Pair ENTER/EXIT events into visits
 */
export function pairEventsIntoVisits(events: GeofenceEventWithVehicle[]): Visit[] {
  const visits: Visit[] = [];
  const openVisits: Map<string, GeofenceEventWithVehicle> = new Map();

  for (const event of events) {
    if (event.eventType === 'ENTER') {
      openVisits.set(event.vehicleId, event);
    } else if (event.eventType === 'EXIT') {
      const enterEvent = openVisits.get(event.vehicleId);
      if (enterEvent) {
        const duration = Math.round(
          (event.timestamp.getTime() - enterEvent.timestamp.getTime()) / 60000
        );
        visits.push({
          vehicleId: event.vehicleId,
          vehicle: event.Vehicle,
          enterTime: enterEvent.timestamp.toISOString(),
          exitTime: event.timestamp.toISOString(),
          enterLat: enterEvent.lat,
          enterLon: enterEvent.lon,
          exitLat: event.lat,
          exitLon: event.lon,
          durationMinutes: duration,
        });
        openVisits.delete(event.vehicleId);
      }
    }
  }

  // Add incomplete visits (entered but not exited within period)
  for (const [, enterEvent] of openVisits) {
    visits.push({
      vehicleId: enterEvent.vehicleId,
      vehicle: enterEvent.Vehicle,
      enterTime: enterEvent.timestamp.toISOString(),
      exitTime: null,
      enterLat: enterEvent.lat,
      enterLon: enterEvent.lon,
      exitLat: null,
      exitLon: null,
      durationMinutes: null,
    });
  }

  return visits.sort((a, b) => new Date(b.enterTime).getTime() - new Date(a.enterTime).getTime());
}

/**
 * Build update data object for geofence update
 * Note: Uses Record type since input comes from validated Zod schemas with string enums
 */
export function buildGeofenceUpdateData(data: UpdateGeofenceInput): Record<string, unknown> {
  const updateData: Record<string, unknown> = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.type !== undefined) updateData.type = data.type;
  if (data.geometry !== undefined) updateData.geometry = data.geometry;
  if (data.centerLat !== undefined) updateData.centerLat = data.centerLat;
  if (data.centerLon !== undefined) updateData.centerLon = data.centerLon;
  if (data.radius !== undefined) updateData.radius = data.radius;
  if (data.type === 'CIRCLE') {
    // The other half would otherwise linger and lie: matchers ignore it, but
    // exports and previews would keep drawing a polygon that no longer fires.
    updateData.geometry = null;
  } else if (data.type === 'POLYGON') {
    updateData.centerLat = null;
    updateData.centerLon = null;
    updateData.radius = null;
  }
  if (data.color !== undefined) updateData.color = data.color;
  if (data.category !== undefined) updateData.category = data.category;
  if (data.speedLimit !== undefined) updateData.speedLimit = data.speedLimit;
  if (data.alertOnEnter !== undefined) updateData.alertOnEnter = data.alertOnEnter;
  if (data.alertOnExit !== undefined) updateData.alertOnExit = data.alertOnExit;
  if (data.alertMinDwell !== undefined) updateData.alertMinDwell = data.alertMinDwell;
  if (data.alertMaxDwell !== undefined) updateData.alertMaxDwell = data.alertMaxDwell;
  if (data.activeStartTime !== undefined) updateData.activeStartTime = data.activeStartTime;
  if (data.activeEndTime !== undefined) updateData.activeEndTime = data.activeEndTime;
  if (data.activeDays !== undefined) updateData.activeDays = data.activeDays;
  if (data.applyToAll !== undefined) updateData.applyToAll = data.applyToAll;
  if (data.groupId !== undefined) updateData.groupId = data.groupId;

  // Handle vehicle assignment
  if (data.vehicleIds !== undefined) {
    updateData.vehicleLinks = {
      deleteMany: {},
      createMany: {
        data: data.vehicleIds.map((vehicleId: string) => ({ vehicleId })),
      },
    };
  }

  return updateData;
}
