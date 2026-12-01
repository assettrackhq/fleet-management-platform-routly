import { hasValidCoordinates, parseTelemetryTimestamp } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { TelemetryMessage } from 'fleet-telematics-engine';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { isManagerOrAbove, requireOrganizationId } from '../../../plugins/tenant.js';
import { statusSince } from '../../../services/fleetStream/statusSince.js';
import { channelConfigsByVehicle } from '../../../services/ingest/deviceIndex.js';
import { PlaceNameService } from '../../../services/places/PlaceNameService.js';
import { resolveMappings } from '../../../services/sensors/mappings.js';
import { getOfflineThresholdMinutes } from '../../../services/settings.js';
import { loadVehicle } from '../../../services/vehicles/access.js';
import { computeVehicleStatus, getOfflineThresholdMs } from '../helpers.js';
import { vehicleIdParam } from '../schemas.js';
import { vehicleStateResponses } from './responses.js';
import { namedSensors, rawOf } from './stateSensors.js';

/**
 * How far back a slow sensor is looked for; see `namedSensors`. Whichever of
 * the two binds first: on a tracker reporting every ten seconds, 200 messages
 * is the last half hour rather than the last hour.
 */
const RECENT_WINDOW_MS = 60 * 60 * 1000;
const RECENT_LIMIT = 200;

const iso = (value: string | null | undefined) =>
  parseTelemetryTimestamp(value)?.toISOString() ?? null;

/**
 * GET /v1/vehicles/:id/state — one vehicle as it is now, with every sensor.
 *
 * `/v1/fleet/live` answers this for the whole fleet from ten fixed channels;
 * the vehicle page needs the rest of the message too. The newest position
 * comes off the cheap latest-position read and fixes the window; the messages
 * in the hour before it carry the open sensor map.
 */
export async function registerStateRoute(fastify: FastifyInstance) {
  fastify.get(
    '/v1/vehicles/:id/state',
    {
      schema: {
        ...requestSchemas({ params: vehicleIdParam }),
        operationId: 'getVehicleState',
        summary: 'Get live vehicle state',
        description:
          "Returns one vehicle's current state: last position with place name, derived status (moving, parked, idle, offline) and since when, last-seen time, and every named sensor — the normalised channels and the sensors defined in its sensor mapping — with value, unit, source parameter and the time it last reported. MANAGER and above also get `raw`, every parameter of the last message. Unpowered assets report no ignition. Never cached. Returns 404 for a vehicle outside the caller's organization or grant.",
        tags: ['vehicles'],
        response: vehicleStateResponses.response,
      },
      config: { responseSchemas: vehicleStateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);
      const vehicle = await loadVehicle(fastify, request, requireOrganizationId(request), id);
      // The unit's sensors as ingest resolved them (#110), from the cached index.
      const config = (await channelConfigsByVehicle(fastify)).get(vehicle.id) ?? null;

      const stored = vehicle.ident
        ? await fastify.telemetry.getLatestPositionByIdent(vehicle.ident)
        : null;
      const storedAt = parseTelemetryTimestamp(stored?.timestamp);

      // A last position from before the tracker was installed is whatever
      // else carried it, not this vehicle, and the hour of history behind it
      // starts no earlier than the install (`device_assignment.began_at`).
      const { deviceSince } = vehicle;
      const position = storedAt && (!deviceSince || storedAt >= deviceSince) ? stored : null;
      const lastAt = position ? storedAt : null;

      let recent: TelemetryMessage[] = [];
      if (vehicle.ident && position && lastAt) {
        const since = new Date(lastAt.getTime() - RECENT_WINDOW_MS);
        recent = await fastify.telemetry.getMessagesByIdent(
          vehicle.ident,
          deviceSince && deviceSince > since ? deviceSince : since,
          lastAt,
          { limit: RECENT_LIMIT }
        );
        // The view and the table can disagree for a moment around a merge;
        // the position is still the truth about where the vehicle is.
        if (recent.length === 0) recent = [{ ...position, sensors: {} }];
        recent = recent.map((row) => ({ ...row, timestamp: iso(row.timestamp) ?? row.timestamp }));
      }

      const latest = recent[0] ?? null;
      const minutes = await getOfflineThresholdMinutes(fastify, organizationId);
      const status = computeVehicleStatus(latest, {
        offlineThresholdMs: getOfflineThresholdMs(minutes),
        assetClass: vehicle.assetClass,
      });
      const lastSeen = latest?.timestamp ?? null;
      const located = latest && hasValidCoordinates(latest.lat, latest.lon) ? latest : null;

      const [place, since, mappings] = await Promise.all([
        located
          ? new PlaceNameService(fastify).resolve(organizationId, located)
          : Promise.resolve(null),
        statusSince(fastify, vehicle.id, status, lastSeen),
        resolveMappings(fastify),
      ]);

      return reply.send({
        vehicleId: vehicle.id,
        assetClass: vehicle.assetClass,
        status,
        statusSince: since,
        lastSeen,
        position: located
          ? {
              lat: located.lat,
              lon: located.lon,
              course: located.course,
              speed: located.speed,
              altitude: located.altitude,
              satellites: located.satellites,
            }
          : null,
        place,
        sensors: namedSensors(recent, config, vehicle.assetClass, mappings.get(vehicle.id)),
        // Raw parameters can hold a SIM number or a service field, so they are
        // a manager's. Left off entirely rather than nulled, so a
        // USER cannot tell an empty message from a withheld one.
        ...(isManagerOrAbove(request) ? { raw: latest ? rawOf(latest) : null } : {}),
      });
    }
  );
}
