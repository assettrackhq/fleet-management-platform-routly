import type { EventAction, EventActionTrigger } from '@prisma/client';
import { eventTypeOfSlug } from '@routly/shared';
import { isPointInGeofence } from 'fleet-telematics-analytics';

export interface MatchableEvent {
  /** The event's id, or the closed trip activity's when `source` is `activity`. */
  id: string;
  /** What `id` names; the alert records it in `event_id` or `activity_id`. */
  source?: 'event' | 'activity';
  vehicleId: string;
  type: string;
  timestamp: Date;
  lat?: number | null;
  lon?: number | null;
  data?: Record<string, unknown>;
}

/** An action with the slug of the event type it belongs to. */
export type ActionWithType = EventAction & {
  EventType: { slug: string };
  vehicleIds: string[];
  groupIds: string[];
  geofenceIds: string[];
};

export interface GeofenceShape {
  id: string;
  type: 'CIRCLE' | 'POLYGON';
  geometry: unknown;
  centerLat: number | null;
  centerLon: number | null;
  radius: number | null;
}

/**
 * Whether a rule wants to hear about this event.
 *
 * Scope is a union, not an intersection: a rule naming both vehicles and groups
 * matches either. Intersecting reads as "vehicles in this group", which is a
 * question nobody asks of a rule and which would silently match nothing
 * whenever the two lists did not overlap.
 */
export function actionMatches(
  rule: ActionWithType,
  event: MatchableEvent,
  context: { groupId: string | null; geofences: GeofenceShape[] }
): boolean {
  if (!rule.isEnabled) return false;
  if (!eventTypesFor(rule.EventType.slug, rule.trigger).includes(event.type)) return false;

  const scoped = rule.vehicleIds.length > 0 || rule.groupIds.length > 0;
  if (scoped) {
    const byVehicle = rule.vehicleIds.includes(event.vehicleId);
    const byGroup = context.groupId !== null && rule.groupIds.includes(context.groupId);
    if (!byVehicle && !byGroup) return false;
  }

  if (rule.geofenceIds.length > 0 && !happenedInside(rule, event, context.geofences)) {
    return false;
  }

  return true;
}

/**
 * The `Event.type` values an action's event type stands for.
 *
 * The type is stored by slug — `speeding`, `harsh_braking` — while the engine
 * writes codes: `HARSH_BRAKING` for an instant event, `SPEEDING_START` and
 * `SPEEDING_END` for one that lasts. By default an action fires on the code
 * and the opening of an interval — the moment to tell somebody — and not on
 * the close, which would raise the same incident twice. `END` and `BOTH` are
 * for the actions that want the close.
 */
function eventTypesFor(slug: string, trigger: EventActionTrigger): string[] {
  const code = eventTypeOfSlug(slug);
  if (trigger === 'END') return [`${code}_END`];
  if (trigger === 'BOTH') return [code, `${code}_START`, `${code}_END`];
  return [code, `${code}_START`];
}

/**
 * Two ways an event can be in a zone: it carries the geofence id — which every
 * geofence event does — or its coordinates fall inside one. Checking the id
 * first means a `GEOFENCE_ENTER` still matches when the vehicle has already
 * moved a few metres past the boundary by the time the position was written.
 */
function happenedInside(
  rule: ActionWithType,
  event: MatchableEvent,
  geofences: GeofenceShape[]
): boolean {
  const named = event.data?.geofenceId;
  if (typeof named === 'string' && rule.geofenceIds.includes(named)) return true;

  if (event.lat == null || event.lon == null) return false;

  const wanted = geofences.filter((geofence) => rule.geofenceIds.includes(geofence.id));
  return wanted.some((geofence) => isPointInGeofence(event.lat!, event.lon!, geofence));
}

/**
 * The identity of an incident, for suppression.
 *
 * Rule, vehicle, and what the incident is about within the vehicle — the
 * geofence when there is one, so a truck entering two zones raises two alerts
 * rather than one; the service plan for a maintenance crossing, so an oil
 * change and a brake inspection overdue on the same van in the same window are
 * two incidents; the document for an expiry, so insurance and inspection lapsing
 * together are two as well — plus the bucket the event fell in. The bucket is what makes
 * this unique per window and therefore enforceable by the database.
 */
export function dedupeKeyFor(rule: EventAction, event: MatchableEvent): string {
  const bucket =
    rule.dedupeWindowSec > 0
      ? Math.floor(event.timestamp.getTime() / (rule.dedupeWindowSec * 1000))
      : // No suppression: every event is its own incident.
        event.id;
  return `${rule.id}:${event.vehicleId}:${discriminatorOf(event)}:${bucket}`;
}

/**
 * The geofence id as it always was, so keys already in the table keep meaning
 * what they meant; a plan is prefixed so it can never read as a zone, and
 * only maintenance events are asked for one.
 */
function discriminatorOf(event: MatchableEvent): string {
  const geofenceId = event.data?.geofenceId;
  if (typeof geofenceId === 'string') return geofenceId;
  const planId = event.data?.planId;
  if (event.type.startsWith('MAINTENANCE_') && typeof planId === 'string') return `plan:${planId}`;
  const documentKey = event.data?.documentKey;
  if (event.type.startsWith('DOCUMENT_') && typeof documentKey === 'string') {
    return `doc:${documentKey}`;
  }
  return '';
}

export function dedupeUntilFor(rule: EventAction, event: MatchableEvent): Date {
  if (rule.dedupeWindowSec <= 0) return event.timestamp;
  const windowMs = rule.dedupeWindowSec * 1000;
  const bucketStart = Math.floor(event.timestamp.getTime() / windowMs) * windowMs;
  return new Date(bucketStart + windowMs);
}
