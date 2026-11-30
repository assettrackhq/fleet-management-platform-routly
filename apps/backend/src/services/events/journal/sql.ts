import { Prisma } from '@prisma/client';
import {
  EDGE_OF,
  JOURNAL_SOURCES,
  type JournalQuery,
  type JournalScope,
  TRIP_TYPES,
} from './filter.js';

function vehicleClause(column: string, vehicleIds: string[] | null): Prisma.Sql {
  if (vehicleIds === null) return Prisma.empty;
  if (vehicleIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND ${Prisma.raw(column)} IN (${Prisma.join(vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})`;
}

/**
 * Every source in one column set, each branch naming its columns: whichever
 * branch comes first names the union's, and a filter can leave any one first.
 * `reach` is how far a row extends, for the window: an open interval reaches
 * forever, a point event only its moment.
 */
function activityRows(scope: JournalScope): Prisma.Sql {
  return Prisma.sql`
    SELECT 'activity'::text AS source, a.id, a."kind" AS type, a."vehicle_id" AS "vehicleId", a."driver_id" AS "driverId",
      a.severity::text AS severity, a."began_at" AS begin, a."ended_at" AS "end", (a."ended_at" IS NULL) AS active,
      COALESCE(a."ended_at", 'infinity'::timestamptz) AS reach,
      EXTRACT(EPOCH FROM (COALESCE(a."ended_at", now()) - a."began_at"))::float8 AS "durationS",
      NULL::float8 AS lat, NULL::float8 AS lon,
      a.metrics->>'geofenceId' AS "geofenceId", a.metrics AS payload,
      NULL::text AS title, NULL::text AS status, NULL::text AS "eventId", NULL::uuid AS "activityId"
    FROM "activity" a JOIN "vehicle" v ON v.id = a."vehicle_id"
    WHERE v."organization_id" = ${scope.organizationId}::uuid ${vehicleClause('a."vehicle_id"', scope.vehicleIds)}`;
}

/**
 * The activity type an event belongs to: its edge's, or the slug of the type
 * that raised it. A configured type writes its event under the slug's code
 * (`DOOR_OPEN`) and its interval under the slug (`door-open`), so the event
 * finds its type by the id it carries (`et`, joined below), not by spelling.
 */
const COVERING_TYPE = Prisma.sql`CASE e.type ${Prisma.join(
  Object.entries(EDGE_OF).map(([edge, type]) => Prisma.sql`WHEN ${edge} THEN ${type}`),
  ' '
)} ELSE COALESCE(et.slug, e.type) END`;

/**
 * Events that no activity already tells: a stateful event type opens an
 * activity of its own slug and fires a point event at the same moment, and an
 * IDLE_START sits on the first instant of its idle. The interval is the one
 * worth a row. An event that raised an alert steps aside
 * for the alert when alerts are listed — the same thing, said louder.
 */
function eventRows(scope: JournalScope, withAlerts: boolean): Prisma.Sql {
  const raised = withAlerts
    ? Prisma.sql`AND NOT EXISTS (SELECT 1 FROM "alert" al WHERE al."event_id" = e.id::text)`
    : Prisma.empty;
  return Prisma.sql`
    SELECT 'event'::text AS source, e.id, e.type, e."vehicle_id" AS "vehicleId", NULL::uuid AS "driverId",
      COALESCE(e.data->>'severity', et.severity::text) AS severity,
      e.timestamp AS begin, e."end_timestamp" AS "end",
      false AS active, COALESCE(e."end_timestamp", e.timestamp) AS reach,
      EXTRACT(EPOCH FROM (e."end_timestamp" - e.timestamp))::float8 AS "durationS",
      e.lat, e.lon, e."geofence_id"::text AS "geofenceId", e.data AS payload,
      NULL::text AS title, NULL::text AS status, NULL::text AS "eventId", NULL::uuid AS "activityId"
    FROM "event" e
    LEFT JOIN "event_type_config" et ON et.id = e."event_type_id"
    WHERE e."organization_id" = ${scope.organizationId}::uuid ${vehicleClause('e."vehicle_id"', scope.vehicleIds)}
      AND NOT EXISTS (
        SELECT 1 FROM "activity" a
        WHERE a."vehicle_id" = e."vehicle_id" AND a."kind" = ${COVERING_TYPE}
          AND a."began_at" <= e.timestamp AND (a."ended_at" IS NULL OR a."ended_at" >= e.timestamp)
      )
      ${raised}`;
}

/** An alert is open until somebody resolves it, like an interval until it ends. */
function alertRows(scope: JournalScope): Prisma.Sql {
  return Prisma.sql`
    SELECT 'alert'::text AS source, al.id, al.type, al."vehicle_id" AS "vehicleId", NULL::uuid AS "driverId",
      al.severity::text AS severity, al.timestamp AS begin, al."resolved_at" AS "end",
      (al.status <> 'RESOLVED') AS active,
      COALESCE(al."resolved_at", 'infinity'::timestamptz) AS reach,
      EXTRACT(EPOCH FROM (COALESCE(al."resolved_at", now()) - al.timestamp))::float8 AS "durationS",
      NULL::float8 AS lat, NULL::float8 AS lon, al.data->>'geofenceId' AS "geofenceId",
      al.data AS payload, al.title, al.status::text AS status, al."event_id" AS "eventId",
      al."activity_id" AS "activityId"
    FROM "alert" al
    WHERE al."organization_id" = ${scope.organizationId}::uuid ${vehicleClause('al."vehicle_id"', scope.vehicleIds)}`;
}

/** The union of the requested sources, as a subquery Postgres pushes filters into. */
function unionOf(scope: JournalScope, query: JournalQuery): Prisma.Sql {
  const sources = new Set(query.sources?.length ? query.sources : JOURNAL_SOURCES);
  const parts: Prisma.Sql[] = [];
  if (sources.has('activity')) parts.push(activityRows(scope));
  if (sources.has('event')) parts.push(eventRows(scope, sources.has('alert')));
  if (sources.has('alert')) parts.push(alertRows(scope));
  return Prisma.sql`(${Prisma.join(parts, ' UNION ALL ')}) j`;
}

/** Where the last page ended: `(begin, id)` of its last row, which the next page starts after. */
export interface JournalPosition {
  at: string;
  id: string;
}

function filters(query: JournalQuery, after: JournalPosition | null): Prisma.Sql {
  const parts: Prisma.Sql[] = [Prisma.sql`TRUE`];
  if (query.types?.length) {
    parts.push(Prisma.sql`j.type IN (${Prisma.join(query.types)})`);
  } else if (!query.withTrips) {
    parts.push(Prisma.sql`j.type NOT IN (${Prisma.join([...TRIP_TYPES])})`);
  }
  if (query.severity) parts.push(Prisma.sql`j.severity = ${query.severity}`);
  if (query.active !== undefined) parts.push(Prisma.sql`j.active = ${query.active}`);
  if (query.driverId) parts.push(Prisma.sql`j."driverId" = ${query.driverId}::uuid`);
  if (query.geofenceId) parts.push(Prisma.sql`j."geofenceId" = ${query.geofenceId}`);
  // Overlap, not containment: what began before the window and ended inside
  // it happened inside it too.
  if (query.from) parts.push(Prisma.sql`j.reach >= ${query.from}`);
  if (query.to) parts.push(Prisma.sql`j.begin <= ${query.to}`);
  if (after)
    parts.push(Prisma.sql`(j.begin, j.id) < (${after.at}::timestamptz, ${after.id}::uuid)`);
  return Prisma.join(parts, ' AND ');
}

export interface JournalRawRow {
  source: (typeof JOURNAL_SOURCES)[number];
  id: string;
  type: string;
  vehicleId: string;
  driverId: string | null;
  severity: string | null;
  begin: Date;
  end: Date | null;
  active: boolean;
  durationS: number | null;
  lat: number | null;
  lon: number | null;
  geofenceId: string | null;
  payload: Prisma.JsonValue;
  title: string | null;
  status: string | null;
  eventId: string | null;
  activityId: string | null;
  vehicleName: string;
  plateNumber: string | null;
  driverName: string | null;
  geofenceName: string | null;
}

/**
 * Newest first on `(begin, id)`, the id making the order total, so a tie
 * cannot come back rearranged on the next page. One row more than `limit` is
 * read: it only says there is another page.
 */
export function journalPageSql(
  scope: JournalScope,
  query: JournalQuery,
  after: JournalPosition | null
): Prisma.Sql {
  return Prisma.sql`
    SELECT j.source, j.id, j.type, j."vehicleId", j."driverId", j.severity, j.begin, j."end",
      j.active, j."durationS", j.lat, j.lon, j."geofenceId", j.payload, j.title, j.status,
      j."eventId", j."activityId",
      v.name AS "vehicleName", v."plate_number" AS "plateNumber", d.name AS "driverName", g.name AS "geofenceName"
    FROM ${unionOf(scope, query)}
    JOIN "vehicle" v ON v.id = j."vehicleId"
    LEFT JOIN "driver" d ON d.id = j."driverId"
    LEFT JOIN "geofence" g ON g.id::text = j."geofenceId"
    WHERE ${filters(query, after)}
    ORDER BY j.begin DESC, j.id DESC
    LIMIT ${query.limit + 1}`;
}
