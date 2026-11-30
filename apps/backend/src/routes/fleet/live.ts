import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import {
  expandGroupDescendants,
  resolveVehicleScope,
  toVehicleIdFilter,
} from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { stateListAjv } from '../../schemas/common.js';
import {
  holdsConfigured,
  resolveStateFilter,
  stateCatalog,
} from '../../services/fleetStream/activeStates/index.js';
import { assembleLiveRows, loadLiveContext } from '../../services/fleetStream/liveRows.js';
import { fleetLiveResponses, querySchema } from '../../services/fleetStream/liveSchemas.js';
import { findLiveVehicles } from '../../services/fleetStream/liveVehicles.js';
import { availableChannels } from '../../services/fleetStream/sensors.js';
import { badRequest } from '../../utils/httpErrors.js';

/**
 * The fleet as it is right now.
 *
 * `/v1/vehicles` answers a different question: it aggregates a chosen period —
 * trips, distance, idle minutes — which is a summary of the past, and the fleet
 * table was built on it. This returns current state instead: the latest reading
 * of every telemetry channel the vehicle reports, the derived status, and the
 * last event, per vehicle, in three queries regardless of fleet size.
 *
 * Uncached on purpose. The list endpoint caches for a minute because a daily
 * aggregate does not move; a live view that is a minute stale is not live.
 */
export default async function liveRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/fleet/live',
    {
      schema: {
        ...requestSchemas({ query: querySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            search: { type: 'string' },
            groupId: { type: 'string' },
            status: { type: 'string', enum: ['moving', 'parked', 'idle', 'offline'] },
            state: stateListAjv,
            vehicleIds: { type: 'string' },
            limit: { type: 'number', default: 500 },
          },
        },
        operationId: 'getFleetLive',
        summary: 'Get live fleet state',
        description:
          'Returns the current state of every active vehicle: derived status (moving, parked, idle, offline), active states with display settings (system states plus open configured intervals), the catalog of states the organization shows on the map or the unit list, last position and place name, latest value of each telemetry sensor channel, speed limit, fuel tank volume, the current driver (open assignment first, static default next) and the last event. Never cached. Filter by search, group (subgroups included), status, state or an explicit list of vehicle IDs; isTruncated is true when more vehicles matched than limit. Users restricted to specific vehicles only see those.',
        tags: ['fleet'],
        response: fleetLiveResponses.response,
      },
      config: { responseSchemas: fleetLiveResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { search, groupId, status, state, vehicleIds, limit } = querySchema.parse(
        request.query
      );

      const context = await loadLiveContext(fastify, organizationId);

      // `state=` resolves exactly as it does on `/v1/vehicles`, so the two
      // endpoints answer the same question: an unknown slug is a 400 rather
      // than a silent empty page, and a system state the operator has hidden
      // from the map still filters by its status.
      const stateFilter =
        state === undefined ? null : resolveStateFilter(state, context.displays, badRequest);

      const where: Record<string, unknown> = { organizationId, archivedAt: null };

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { plateNumber: { contains: search, mode: 'insensitive' } },
        ];
      }

      if (groupId) {
        where.groupId = {
          in: await expandGroupDescendants(fastify, requireOrganizationId(request), [groupId]),
        };
      }

      // An explicit ask narrows the set; a grant narrows it again. Intersecting
      // rather than overwriting, so naming a vehicle can never widen access.
      const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
      const idFilter =
        accessibleIds === null
          ? vehicleIds
          : (vehicleIds ?? accessibleIds).filter((id) => accessibleIds.includes(id));
      if (idFilter) where.id = { in: idFilter };

      // One past the cap, so the client can be told the view is partial
      // instead of quietly believing it has the whole fleet.
      const vehicles = await findLiveVehicles(fastify.prisma, where, limit + 1);

      const isTruncated = vehicles.length > limit;
      const page = isTruncated ? vehicles.slice(0, limit) : vehicles;

      const { rows, openByVehicle } = await assembleLiveRows(
        fastify,
        organizationId,
        page,
        context
      );

      // Status is derived from live telemetry rather than stored, so it cannot
      // be a database filter — the same reason `/v1/vehicles` filters it here.
      // `state` narrows the same rows by active state slug instead.
      // Several states read as any of them; `status` beside them must hold too.
      const now = Date.now();
      const filtered = rows.filter((row) => {
        if (status && row.status !== status) return false;
        if (!stateFilter) return true;
        if (stateFilter.statuses.includes(row.status)) return true;
        // The open intervals and the last event themselves, not the
        // assembled states: a type flagged for neither the map nor the list
        // is still held, and the list and the summary count it.
        return holdsConfigured(stateFilter, openByVehicle.get(row.id) ?? [], row.lastEvent, now);
      });

      return reply.send({
        generatedAt: new Date().toISOString(),
        // Described from the vehicles actually returned: a column for a sensor
        // nobody in this fleet carries is a column of blanks.
        sensors: availableChannels(rows.map((row) => row.sensors)),
        // From configuration rather than from the vehicles: the legend and the
        // filter name a state before any vehicle is in it.
        states: stateCatalog(context.displays),
        vehicles: filtered,
        total: filtered.length,
        isTruncated,
      });
    }
  );
}
