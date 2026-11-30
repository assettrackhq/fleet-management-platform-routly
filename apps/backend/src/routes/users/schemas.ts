import { UpdateUserPreferencesSchema, UserRoleSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';

/**
 * Response schemas for the 3 users operations (see
 * `lib/openapi/response.ts` for the mechanism).
 *
 * The profile reuses the shared role enum but not `UserSchema`: this route
 * answers with a flat `organizationId` plus a nested `organization`, and no
 * `isActive`. Preferences use the response schema declared here, including
 * every notification category.
 */

const userProfileSchema = z.looseObject({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  role: UserRoleSchema,
  organizationId: z.string(),
  organization: z.looseObject({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
  }),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

const notificationTogglesSchema = z.looseObject({
  speeding: z.boolean(),
  harsh: z.boolean(),
  idle: z.boolean(),
  geofence: z.boolean(),
  trip: z.boolean(),
  maintenance: z.boolean(),
  fuel: z.boolean(),
});

export const userPreferencesSchema = z.looseObject({
  fleetColumns: z.array(z.string()).nullable(),
  tableColumns: z.record(z.string(), z.array(z.string()).nullable()).nullable(),
  pageLayouts: z.record(z.string(), z.unknown()).nullable(),
  language: z.string(),
  timezone: z.string(),
  dateFormat: z.string(),
  timeFormat: z.string(),
  distanceUnit: z.string(),
  speedUnit: z.string(),
  volumeUnit: z.string(),
  mapStyle: z.string(),
  mapZoom: z.number(),
  showTraffic: z.boolean(),
  clusterMarkers: z.boolean(),
  notifications: z.looseObject({
    inApp: notificationTogglesSchema,
    email: notificationTogglesSchema,
    emailDigest: z.string().nullable(),
  }),
});

export const userProfileResponses = responseSchemas({ 200: userProfileSchema });

export const userPreferencesResponses = responseSchemas({ 200: userPreferencesSchema });

const prefs = UpdateUserPreferencesSchema.shape;

/**
 * The PATCH body with a description on every field. Documentation only: the
 * handler still parses the shared `UpdateUserPreferencesSchema`, which this
 * extends without changing a single rule.
 */
export const documentedUpdatePreferences = UpdateUserPreferencesSchema.extend({
  fleetColumns: prefs.fleetColumns.describe(
    'Fleet table column keys in display order. null restores the default columns.'
  ),
  tableColumns: prefs.tableColumns.describe(
    'Column keys per record table, keyed by table id. Null per table restores its default columns.'
  ),
  pageLayouts: prefs.pageLayouts.describe(
    'Map of screen key to its arranged layout (max 20 screens). null restores every default layout.'
  ),
  language: prefs.language.describe('UI language code, 2-10 characters, e.g. "en" or "sv".'),
  timezone: prefs.timezone.describe(
    'IANA timezone name used to display times, e.g. "Europe/Stockholm".'
  ),
  dateFormat: prefs.dateFormat.describe(
    'Date display pattern, up to 20 characters, e.g. "YYYY-MM-DD".'
  ),
  timeFormat: prefs.timeFormat.describe('Clock style: "12h" or "24h".'),
  distanceUnit: prefs.distanceUnit.describe('Distance unit: "km" (kilometres) or "mi" (miles).'),
  speedUnit: prefs.speedUnit.describe('Speed unit: "km/h" or "mph".'),
  volumeUnit: prefs.volumeUnit.describe('Fuel volume unit: "L" (litres) or "gal" (gallons).'),
  mapStyle: prefs.mapStyle.describe(
    'Map style: "auto" follows the app theme, or force "dark", "light" or "satellite".'
  ),
  mapZoom: prefs.mapZoom.describe('Default map zoom level, integer 1-20.'),
  showTraffic: prefs.showTraffic.describe('Show the traffic layer on maps.'),
  clusterMarkers: prefs.clusterMarkers.describe(
    'Group nearby vehicle markers into clusters on maps.'
  ),
  notifyInAppSpeeding: prefs.notifyInAppSpeeding.describe(
    'In-app notification for speeding events.'
  ),
  notifyInAppHarsh: prefs.notifyInAppHarsh.describe(
    'In-app notification for harsh driving events (braking, acceleration, cornering).'
  ),
  notifyInAppIdle: prefs.notifyInAppIdle.describe('In-app notification for excessive idling.'),
  notifyInAppGeofence: prefs.notifyInAppGeofence.describe(
    'In-app notification for geofence enter/exit events.'
  ),
  notifyInAppTrip: prefs.notifyInAppTrip.describe('In-app notification for trip start/end.'),
  notifyInAppMaintenance: prefs.notifyInAppMaintenance.describe(
    'In-app notification for maintenance due or overdue.'
  ),
  notifyInAppFuel: prefs.notifyInAppFuel.describe('In-app notification for fuel events.'),
  notifyEmailSpeeding: prefs.notifyEmailSpeeding.describe(
    'Email notification for speeding events.'
  ),
  notifyEmailHarsh: prefs.notifyEmailHarsh.describe('Email notification for harsh driving events.'),
  notifyEmailIdle: prefs.notifyEmailIdle.describe('Email notification for excessive idling.'),
  notifyEmailGeofence: prefs.notifyEmailGeofence.describe(
    'Email notification for geofence enter/exit events.'
  ),
  notifyEmailTrip: prefs.notifyEmailTrip.describe('Email notification for trip start/end.'),
  notifyEmailMaintenance: prefs.notifyEmailMaintenance.describe(
    'Email notification for maintenance due or overdue.'
  ),
  notifyEmailFuel: prefs.notifyEmailFuel.describe('Email notification for fuel events.'),
  emailDigest: prefs.emailDigest.describe(
    'Email digest frequency: "daily" or "weekly". null turns the digest off.'
  ),
});
