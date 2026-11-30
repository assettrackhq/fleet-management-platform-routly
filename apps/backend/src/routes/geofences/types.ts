export interface GeofenceEventWithVehicle {
  id: string;
  vehicleId: string;
  eventType: string;
  timestamp: Date;
  lat: number;
  lon: number;
  Vehicle: { id: string; name: string; plateNumber: string };
}

export interface Visit {
  vehicleId: string;
  vehicle: { id: string; name: string; plateNumber: string };
  enterTime: string;
  exitTime: string | null;
  enterLat: number;
  enterLon: number;
  exitLat: number | null;
  exitLon: number | null;
  durationMinutes: number | null;
}

export interface GeofenceResponseInput {
  id: string;
  name: string;
  description: string | null;
  type: string;
  geometry: unknown;
  centerLat: number | null;
  centerLon: number | null;
  radius: number | null;
  color: string;
  category: string | null;
  speedLimit: number | null;
  alertOnEnter: boolean;
  alertOnExit: boolean;
  alertMinDwell: number | null;
  alertMaxDwell: number | null;
  activeStartTime: string | null;
  activeEndTime: string | null;
  activeDays: number[];
  applyToAll: boolean;
  isActive: boolean;
  groupId: string | null;
  GeofenceGroup?: { id: string; name: string; color: string } | null;
  _count?: { vehicleLinks: number; events: number };
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Transform geofence to API response format
 */
export function transformGeofenceResponse(
  geofence: GeofenceResponseInput,
  options: { includeGeometry?: boolean } = {}
) {
  const includeGeometry = options.includeGeometry ?? true;

  return {
    id: geofence.id,
    name: geofence.name,
    description: geofence.description,
    type: geofence.type,
    geometry: includeGeometry ? geofence.geometry : null,
    centerLat: geofence.centerLat,
    centerLon: geofence.centerLon,
    radius: geofence.radius,
    color: geofence.color,
    category: geofence.category,
    speedLimit: geofence.speedLimit,
    alertOnEnter: geofence.alertOnEnter,
    alertOnExit: geofence.alertOnExit,
    alertMinDwell: geofence.alertMinDwell,
    alertMaxDwell: geofence.alertMaxDwell,
    activeStartTime: geofence.activeStartTime,
    activeEndTime: geofence.activeEndTime,
    activeDays: geofence.activeDays,
    applyToAll: geofence.applyToAll,
    isActive: geofence.isActive,
    groupId: geofence.groupId,
    group: geofence.GeofenceGroup,
    vehicleCount: geofence._count?.vehicleLinks,
    eventCount: geofence._count?.events,
    createdAt: geofence.createdAt.toISOString(),
    updatedAt: geofence.updatedAt.toISOString(),
  };
}

// Input type for building update data
export interface UpdateGeofenceInput {
  name?: string;
  description?: string | null;
  type?: string;
  geometry?: unknown;
  centerLat?: number | null;
  centerLon?: number | null;
  radius?: number | null;
  color?: string;
  category?: string | null;
  speedLimit?: number | null;
  alertOnEnter?: boolean;
  alertOnExit?: boolean;
  alertMinDwell?: number | null;
  alertMaxDwell?: number | null;
  activeStartTime?: string | null;
  activeEndTime?: string | null;
  activeDays?: number[];
  applyToAll?: boolean;
  groupId?: string | null;
  vehicleIds?: string[];
}

// Re-export Prisma type for helpers
