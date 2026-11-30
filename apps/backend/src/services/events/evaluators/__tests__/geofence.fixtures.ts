import type { GeofenceData } from 'fleet-telematics-analytics';

export const BASE = '2026-01-01T00:00:00.000Z';

// Circle geofence (~1km radius) centered at (59.33, 18.06).
export const CENTER_LAT = 59.33;
export const CENTER_LON = 18.06;
export const circle: GeofenceData = {
  id: 'gf-1',
  name: 'Depot',
  type: 'CIRCLE',
  geometry: null,
  centerLat: CENTER_LAT,
  centerLon: CENTER_LON,
  radius: 1000,
  category: 'depot',
  speedLimit: null,
  alertOnEnter: true,
  alertOnExit: true,
  alertMinDwell: null,
  alertMaxDwell: null,
  activeStartTime: null,
  activeEndTime: null,
  activeDays: [0, 1, 2, 3, 4, 5, 6],
  applyToAll: false,
};

// A point ~2km north of center (well outside the 1km radius).
export const FAR_LAT = CENTER_LAT + 0.02;
