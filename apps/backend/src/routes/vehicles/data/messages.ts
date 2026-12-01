import { MAX_MESSAGE_LOG_DAYS } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { MessageCondition, TelemetryMessage } from 'fleet-telematics-engine';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { resolveIdentWindows } from '../../../services/devices/identWindows.js';
import { CHANNEL_COLUMNS } from '../../../services/fleetStream/sensors.js';
import { loadVehicle } from '../../../services/vehicles/access.js';
import { validationError } from '../../../utils/httpErrors.js';
import { vehicleIdParam } from '../schemas.js';
import { resolveWindow } from './access.js';
import { messagesQuerySchema } from './queries.js';
import { vehicleMessagesResponses } from './responses.js';

/**
 * The log's cursor: opaque base64url of the last row's ISO timestamp. The log
 * runs newest first and `(ident, timestamp)` is the identity of a message, so
 * the time alone says where the next page starts.
 */
function encodeCursor(timestamp: string): string {
  return Buffer.from(timestamp).toString('base64url');
}

function decodeCursor(cursor: string): Date | null {
  const at = new Date(Buffer.from(cursor, 'base64url').toString('utf8'));
  return Number.isNaN(at.getTime()) ? null : at;
}

/**
 * GET /v1/vehicles/:id/messages — the raw message log, newest first.
 *
 * MANAGER and above: every parameter a device sends is here, and some of them
 * are a SIM number or a service field rather than a reading.
 */
export async function registerMessagesRoute(fastify: FastifyInstance) {
  fastify.get(
    '/v1/vehicles/:id/messages',
    {
      preHandler: [fastify.requireManager],
      schema: {
        ...requestSchemas({ params: vehicleIdParam, query: messagesQuerySchema }),
        operationId: 'listVehicleMessages',
        summary: 'List raw vehicle messages',
        description: `Lists the messages the vehicle's tracker sent between from and to, newest first: timestamp, coordinates, speed, course, ignition (null for unpowered assets), satellites, and the raw parameters named in \`params\` as extra columns. \`where\` narrows the log to messages matching every condition (\`speed:gt:80,can.engine.rpm:gte:1500\`), before paging. The window may span at most ${MAX_MESSAGE_LOG_DAYS} days. Cursor-paginated: pass \`page.nextCursor\` as \`cursor\` for the next, older page (limit default 200, max 1000). Requires MANAGER role or above; returns 404 for a vehicle outside the caller's organization or grant.`,
        tags: ['vehicles'],
        response: vehicleMessagesResponses.response,
      },
      config: { responseSchemas: vehicleMessagesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = vehicleIdParam.parse(request.params);
      const query = messagesQuerySchema.parse(request.query);
      const vehicle = await loadVehicle(fastify, request, requireOrganizationId(request), id);
      const { from, to } = resolveWindow(query.from, query.to, MAX_MESSAGE_LOG_DAYS);

      const before = query.cursor ? decodeCursor(query.cursor) : undefined;
      if (before === null) {
        return validationError('Invalid cursor', [
          { field: 'cursor', message: 'Cursor is malformed', code: 'invalid_string' },
        ]);
      }

      const params = query.params ?? [];
      const page = { limit: query.limit, nextCursor: null as string | null };
      const envelope = { vehicleId: vehicle.id, from: from.toISOString(), to: to.toISOString() };
      const filters = query.where ?? [];
      // A trailer's ignition column is the tractor's or a default, never a
      // reading, so a condition on it can match nothing.
      const powered = vehicle.assetClass === 'POWERED';
      const onMissingIgnition = !powered && filters.some((filter) => filter.key === 'ignition');
      if (onMissingIgnition) {
        return reply.send({ ...envelope, params, rows: [], page });
      }
      const where: MessageCondition[] = filters.map(({ key, op, value }) =>
        // Own keys only: `constructor` is a valid parameter name and an
        // inherited property of every object.
        Object.hasOwn(CHANNEL_COLUMNS, key)
          ? { key, column: CHANNEL_COLUMNS[key], op, value }
          : { key, sensor: key, op, value }
      );

      // One row past the page, so whether there is a next one is known
      // without a count. Newest tracker first: a page that the latest one fills
      // never reads the older ones.
      const windows = (await resolveIdentWindows(fastify.prisma, id, from, to)).reverse();
      const fetched: TelemetryMessage[] = [];
      for (const w of windows) {
        if (fetched.length > query.limit) break;
        if (before && w.from >= before) continue;
        const part = await fastify.telemetry.getMessagesByIdent(w.ident, w.from, w.to, {
          limit: query.limit + 1 - fetched.length,
          before,
          where,
        });
        fetched.push(...part);
      }
      const rows = fetched.slice(0, query.limit);
      const last = rows.at(-1);
      if (fetched.length > query.limit && last) page.nextCursor = encodeCursor(last.timestamp);

      return reply.send({
        ...envelope,
        params,
        rows: rows.map((row) => ({
          timestamp: row.timestamp,
          lat: row.lat,
          lon: row.lon,
          speed: row.speed,
          course: row.course,
          ignition: powered ? row.ignition === 1 : null,
          satellites: row.satellites,
          // `Object.hasOwn` for the reason the filter above gives: `constructor`
          // is a valid parameter name and an inherited property of every object.
          params: Object.fromEntries(
            params.map((key) => [key, Object.hasOwn(row.sensors, key) ? row.sensors[key] : null])
          ),
        })),
        page,
      });
    }
  );
}
