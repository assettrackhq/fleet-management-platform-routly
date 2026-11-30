import type { CapturedSensorValues } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { scopedVehicleIds } from '../../../services/activities/where.js';
import { countNotesByTarget, fetchJournalPage } from '../../../services/events/journal/page.js';
import { journalSensorValues } from '../../../services/events/journal/sensorValues.js';
import type { JournalRawRow } from '../../../services/events/journal/sql.js';
import {
  type SensorStatValues,
  sensorStatistics,
} from '../../../services/sensors/statistics/index.js';
import { journalQuerySchema } from './query.js';
import { journalListResponses } from './schemas.js';

const asObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** The payload without the captured values, which the row carries on their own. */
function metricsOf(payload: unknown): Record<string, unknown> {
  const { sensorValues: _captured, ...rest } = asObject(payload);
  return rest;
}

const rowKey = (row: JournalRawRow) => `${row.source}:${row.id}`;

/** An activity still open reads up to now; a point event and an alert have no window. */
function statWindow(row: JournalRawRow, now: Date) {
  const to = row.end ?? (row.active && row.source === 'activity' ? now : null);
  return { id: rowKey(row), vehicleId: row.vehicleId, from: row.begin, to };
}

function present(
  row: JournalRawRow,
  notes: Map<string, number>,
  stats: Map<string, SensorStatValues> | null,
  captured: Map<string, CapturedSensorValues>
) {
  return {
    id: row.id,
    source: row.source,
    type: row.type,
    vehicleId: row.vehicleId,
    Vehicle: { id: row.vehicleId, name: row.vehicleName, plateNumber: row.plateNumber },
    driverId: row.driverId,
    Driver: row.driverId && row.driverName ? { id: row.driverId, name: row.driverName } : null,
    severity: row.severity,
    begin: row.begin.toISOString(),
    end: row.end?.toISOString() ?? null,
    active: row.active,
    durationS: row.durationS === null ? null : Math.max(0, Math.round(row.durationS)),
    lat: row.lat,
    lon: row.lon,
    geofenceId: row.geofenceId,
    Geofence:
      row.geofenceId && row.geofenceName ? { id: row.geofenceId, name: row.geofenceName } : null,
    metrics: metricsOf(row.payload),
    title: row.title,
    status: row.status,
    eventId: row.eventId,
    activityId: row.activityId,
    notesCount: notes.get(row.id) ?? 0,
    ...(stats ? { sensorStats: stats.get(rowKey(row)) ?? {} } : {}),
    sensorValues: captured.get(rowKey(row)) ?? {},
  };
}

/**
 * GET /v1/events/journal — everything that happened across the fleet, in one
 * list: activities (idle, parking, stops, geofence visits, configured stateful
 * events), the point events no activity already tells, and alerts.
 *
 * One query over a union rather than three lists merged in the browser: a
 * page merged from three separately paged sources is ordered only as far as
 * the least complete of them. The order is fixed, newest first on
 * `(begin, id)`, which is what lets a cursor name a position; sorting by
 * another column would need an offset, and so a count.
 */
export default async function journalRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/events/journal',
    {
      schema: {
        ...requestSchemas({ query: journalQuerySchema }),
        operationId: 'listEventsJournal',
        summary: 'List the fleet events journal',
        description:
          'Lists activities (idling, parking, stops, geofence visits and configured stateful events), point events that no activity covers, and alerts in one list, newest first. Trips are left out unless `types` or `withTrips` asks for them. Filters by vehicle, group (with subgroups), driver, type, source, severity, geofence, still-active and time window; in keyset pages (default 50, max 200 per page): pass the nextCursor of the response as cursor for the next page; nextCursor is null on the last. Users restricted to some vehicles only see those vehicles.',
        tags: ['events'],
        response: journalListResponses.response,
      },
      config: { responseSchemas: journalListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = journalQuerySchema.parse(request.query);
      const vehicleIds = await scopedVehicleIds(fastify, request, query);
      const scope = { organizationId, vehicleIds };

      const { data: rows, nextCursor } = await fetchJournalPage(fastify.prisma, scope, query);

      const noted = rows.filter((row) => row.source !== 'alert').map((row) => row.id);
      const notes = await countNotesByTarget(fastify.prisma, organizationId, noted);

      // Only the rows on this page, which the scope above already filtered.
      const keys = query.sensorStats ?? [];
      const now = new Date();
      const [stats, captured] = await Promise.all([
        keys.length > 0
          ? sensorStatistics(
              fastify,
              rows.map((row) => statWindow(row, now)),
              keys
            )
          : null,
        journalSensorValues(fastify.prisma, rows),
      ]);

      return reply.send({
        nextCursor,
        data: rows.map((row) => present(row, notes, stats, captured)),
      });
    }
  );
}
