import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RETENTION_RULES } from '../retention.js';

/**
 * Every table is classified, and this is what makes that true next year too.
 *
 * `RETENTION_RULES` covered five tables out of thirty-eight for a while, and the
 * four it was missing — telemetry, activities, alerts, geofence crossings — were
 * exactly the ones that grow with every message a tracker sends. Nothing said
 * so: the retention screen listed what it knew about, and a table nobody had
 * ruled on looked governed by its absence.
 *
 * So a new model must land in one of the two lists or this fails. Adding it to
 * `NOT_A_LOG` is a perfectly good answer — it just has to be an answer.
 */

const schema = readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../prisma/schema.prisma'),
  'utf8'
);

const models = [...schema.matchAll(/^model (\w+) \{/gm)].map((match) => match[1]);

/**
 * Tables bounded by something other than time, and why.
 *
 * Two kinds: rows describing a thing that exists — a vehicle, a user, a rule —
 * which go when the thing does; and rows that cascade from a table which does
 * have a rule, so pruning that one takes these with it.
 */
const NOT_A_LOG = new Set([
  // One row per entity, removed with the entity.
  'Driver',
  'Geofence',
  'GeofenceGroup',
  'Group',
  'Organization',
  'User',
  'Vehicle',
  'DeviceToken',
  'VehicleAccumulator',
  'Device', // The tracker; goes with its organization, or its partner's pool.
  'DeviceAssignment', // Which tracker fed which vehicle; goes with the vehicle.
  'DeviceSecret', // A device's sealed properties; goes with the device.
  // Configuration and reference data, written by people rather than by traffic.
  'EventAction',
  'AnalysisProfile',
  'CustomFieldDefinition', // Organization configuration; kept until deleted or the org cascades.
  'EventTypeConfig',
  'DeviceType', // The tracker catalogue a SUPER_ADMIN keeps.
  'EventTypeDisplayOverride', // One org's display of a system type; goes with the org or the type.
  'KpiCard',
  'ReportTemplate',
  'CommandTemplate', // A saved command somebody wrote; goes with the organisation.
  'SensorMapping',
  'Sensor', // A unit's sensor list (#110); goes with the vehicle.
  'OrgSetting',
  'SystemSetting',
  'UserPreferences',
  'WebhookSubscription',
  'DiagnosticCode', // One row per code a unit has thrown; its history is the point, and it goes with the vehicle.
  'MaintenancePlan', // A schedule somebody wrote; its history is MaintenanceRecord.
  'MaintenancePlanTemplate', // A reusable schedule shape; plans made from it carry their own history.
  // One row per document date already warned about. Pruning by age would send
  // the same warning again, so it lives as long as the organisation.
  'MaintenanceDocumentAlert',
  // Access grants and assignments: one row per relationship that holds.
  'ApiKey', // A revoked row stays: it is what the audit trail points at.
  'DriverAssignment',
  'UserGroupGrant',
  'UserVehicleGrant',
  // Better Auth owns these and expires its own sessions and tokens.
  'Account',
  'Session',
  'Verification',
  // The OAuth provider's clients, grants and tokens. One row per relationship
  // that holds; a disconnected app takes its tokens with it.
  // note: expired token rows are not swept; a rule on `expiresAt` is the upgrade.
  'OauthClient',
  'OauthResource',
  'OauthClientResource',
  'OauthConsent',
  'OauthAccessToken',
  'OauthRefreshToken',
  'OauthClientAssertion',
  // Swept by the job runner a day after it finishes (services/jobs).
  'Job',
  // The distribution chain. A partner and its token exist until somebody
  // deletes them; the channels and the pool mirror what the provider holds, so
  // a row leaves when the device does, not when it gets old.
  'Partner',
  'PartnerCredential',
  'PartnerChannel',
  // Cascades from a table that does have a rule.
  'ReportRunDelivery', // Permanent ReportRun receipts.
  'AlertDelivery', // Alert
  'TripExpense', // trip activity
  'TripDetail', // Activity
  // Join rows and per-person choices: they go with the row they belong to.
  'GeofenceVehicle',
  'EventActionVehicle',
  'EventActionGroup',
  'EventActionGeofence',
  'NotificationPreference',
]);

describe('what the policy covers', () => {
  const governed = new Set(RETENTION_RULES.map((rule) => rule.table));

  it('has ruled on every model in the schema', () => {
    expect(models.filter((model) => !governed.has(model) && !NOT_A_LOG.has(model))).toEqual([]);
  });

  it('does not classify a model twice', () => {
    expect(models.filter((model) => governed.has(model) && NOT_A_LOG.has(model))).toEqual([]);
  });

  it('names only models that exist', () => {
    const known = new Set(models);
    expect(RETENTION_RULES.map((rule) => rule.table).filter((table) => !known.has(table))).toEqual(
      []
    );
    expect([...NOT_A_LOG].filter((table) => !known.has(table))).toEqual([]);
  });

  it('finds the schema at all', () => {
    // A path that stops resolving would make every assertion above vacuous.
    expect(models.length).toBeGreaterThan(30);
  });
});
