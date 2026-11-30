import {
  CheckPointSchema,
  CreateGeofenceGroupSchema,
  CreateGeofenceSchema,
  GeofenceEventsQuerySchema,
  GeofencesQueryParamsSchema,
  GeofenceVisitsQuerySchema,
  UpdateGeofenceGroupSchema,
  UpdateGeofenceSchema,
} from '@routly/shared';
import { z } from 'zod';

// Parameter schemas
export const geofenceIdParam = z.object({
  id: z.string().uuid().describe('Geofence ID (UUID), from the geofence list.'),
});
export const groupIdParam = z.object({
  id: z.string().uuid().describe('Geofence group ID (UUID), from the geofence group list.'),
});

/**
 * The same shape with a description on the named fields. The schemas the
 * handlers parse live in `@routly/shared` (the frontend validates with them
 * too); these copies feed `requestSchemas` only, so the API document explains
 * each field while parsing stays exactly as it was.
 */
function described<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  texts: { [K in keyof T]?: string }
) {
  const shape: Record<string, z.ZodType> = {};
  const lookup: Record<string, string | undefined> = texts;
  for (const [key, field] of Object.entries(schema.shape)) {
    const text = lookup[key];
    const zodField = field as z.ZodType;
    shape[key] = text ? zodField.describe(text) : zodField;
  }
  return z.object(shape);
}

const NAME = 'Display name, 1-100 characters.';
const COLOR = 'Map color as a hex string, #RRGGBB.';
const geofenceFields = {
  name: NAME,
  description: 'Free-text description, up to 500 characters.',
  type: 'POLYGON (needs `geometry`) or CIRCLE (needs `centerLat`, `centerLon`, `radius`). Default POLYGON.',
  geometry:
    'GeoJSON Polygon, `{type:"Polygon", coordinates:[[[lon,lat],...]]}`: first ring is the outline, closed. Required for POLYGON.',
  centerLat: 'Circle center latitude in degrees, -90 to 90. Required for CIRCLE.',
  centerLon: 'Circle center longitude in degrees, -180 to 180. Required for CIRCLE.',
  radius: 'Circle radius in meters, 10 to 100000. Required for CIRCLE.',
  color: `${COLOR} Default #3B82F6.`,
  category:
    'Purpose of the zone: DEPOT, WAREHOUSE, CUSTOMER, WORK_SITE, GAS_STATION, SERVICE_CENTER, REST_AREA, NO_GO_ZONE, DANGER_ZONE, SCHOOL_ZONE, TERRITORY or CUSTOM. Default CUSTOM.',
  speedLimit: 'Speed limit inside the zone in km/h, 0-300. Exceeding it raises SPEEDING_IN_ZONE.',
  alertOnEnter: 'Raise an alert when an assigned vehicle enters. Default true.',
  alertOnExit: 'Raise an alert when an assigned vehicle leaves. Default true.',
  alertMinDwell: 'Alert if a vehicle stays shorter than this many minutes (1-1440).',
  alertMaxDwell: 'Alert if a vehicle stays longer than this many minutes (1-1440).',
  activeStartTime: 'Start of the daily active window, HH:mm 24-hour. Null means always active.',
  activeEndTime: 'End of the daily active window, HH:mm 24-hour.',
  activeDays: 'Days of the week the zone is active, 0 (Sunday) to 6 (Saturday). Default every day.',
  applyToAll: 'true applies the zone to every vehicle; false only to `vehicleIds`. Default true.',
  vehicleIds: 'Vehicle IDs the zone applies to when `applyToAll` is false.',
  groupId: 'Geofence group ID (UUID) to file the zone under. Null for none.',
};
// A patch has no defaults, so its texts drop the trailing "Default ..." sentence.
const withoutDefaults = (texts: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(texts).map(([key, text]) => [key, text.replace(/ Default [^.]*\.?$/, '')])
  );
const groupFields = {
  name: NAME,
  description: 'Free-text description, up to 500 characters.',
  color: `${COLOR} Default #6B7280.`,
};
const pageFields = {
  page: 'Page number, 1-based. Default 1.',
  limit: 'Items per page, 1-100. Default 50.',
};
const VEHICLE = 'Only this vehicle (ID).';
const FROM = 'Start of the range, inclusive: ISO 8601 UTC.';
const TO = 'End of the range, inclusive: ISO 8601 UTC.';

// Request schemas for the API document. Handlers parse the shared originals.
export const geofencesQueryDoc = described(GeofencesQueryParamsSchema, {
  ...pageFields,
  search: 'Case-insensitive text found in the geofence name or description.',
  category: 'Only this category (see create for the values).',
  groupId: 'Only geofences in this group (ID).',
  isActive: 'Only active (true) or inactive (false) geofences. Default both.',
  includeGeometry: 'Include polygon `geometry` in each item. Default false (smaller response).',
});
export const createGeofenceDoc = described(CreateGeofenceSchema, geofenceFields);
export const updateGeofenceDoc = described(UpdateGeofenceSchema, withoutDefaults(geofenceFields));
export const createGroupDoc = described(CreateGeofenceGroupSchema, groupFields);
export const updateGroupDoc = described(UpdateGeofenceGroupSchema, withoutDefaults(groupFields));
export const checkPointDoc = described(CheckPointSchema, {
  lat: 'Latitude in degrees, -90 to 90.',
  lon: 'Longitude in degrees, -180 to 180.',
  vehicleId: 'Only geofences that apply to this vehicle (ID). Default all active geofences.',
});
export const geofenceEventsQueryDoc = described(GeofenceEventsQuerySchema, {
  ...pageFields,
  vehicleId: VEHICLE,
  eventType: 'Only this event: ENTER, EXIT, DWELL_MIN_ALERT, DWELL_MAX_ALERT or SPEEDING_IN_ZONE.',
  from: `${FROM} Matches event time.`,
  to: `${TO} Matches event time.`,
});
export const geofenceVisitsQueryDoc = described(GeofenceVisitsQuerySchema, {
  vehicleId: VEHICLE,
  from: FROM,
  to: TO,
  limit: 'Most ENTER/EXIT events read to build visits, 100-50000. Default 5000.',
});
