import { MAX_SERIES_POINTS, seriesBucketSeconds } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { SeriesSource } from 'fleet-telematics-engine';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { isManagerOrAbove, requireOrganizationId } from '../../../plugins/tenant.js';
import { resolveIdentWindows } from '../../../services/devices/identWindows.js';
import { CHANNEL_COLUMNS, SENSOR_CHANNELS } from '../../../services/fleetStream/sensors.js';
import { loadVehicle } from '../../../services/vehicles/access.js';
import { forbidden } from '../../../utils/httpErrors.js';
import { vehicleIdParam } from '../schemas.js';
import { resolveWindow } from './access.js';
import { seriesQuerySchema } from './queries.js';
import { vehicleSeriesResponses } from './responses.js';

/** The same ceiling as `/track`: a month is what one request may chart. */
const MAX_SERIES_DAYS = 31;

/**
 * GET /v1/vehicles/:id/series — sensor time series for charts.
 *
 * A key is a normalised channel when one has that name and a raw parameter
 * otherwise. Sensors defined only in the mapping are computed per message and
 * cannot be aggregated in storage, so they are not offered here.
 */
export async function registerSeriesRoute(fastify: FastifyInstance) {
  fastify.get(
    '/v1/vehicles/:id/series',
    {
      schema: {
        ...requestSchemas({ params: vehicleIdParam, query: seriesQuerySchema }),
        operationId: 'getVehicleSeries',
        summary: 'Get vehicle sensor series',
        description: `Returns average, minimum and maximum per time bucket for up to 8 keys between from and to (at most ${MAX_SERIES_DAYS} days), oldest first. A key is a telemetry channel (speed, fuelLevel, externalVoltage, …) or a raw parameter name (can.engine.rpm). Without \`bucket\` the width is chosen so the window has about ${MAX_SERIES_POINTS} points; a narrower one is widened to that. Buckets with no reading for a key are left out of its points. Unpowered assets have no ignition series. Returns 404 for a vehicle outside the caller's organization or grant.`,
        tags: ['vehicles'],
        response: vehicleSeriesResponses.response,
      },
      config: { responseSchemas: vehicleSeriesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = vehicleIdParam.parse(request.params);
      const query = seriesQuerySchema.parse(request.query);
      const vehicle = await loadVehicle(fastify, request, requireOrganizationId(request), id);
      const { from, to } = resolveWindow(query.from, query.to, MAX_SERIES_DAYS);
      const bucketSeconds = seriesBucketSeconds(to.getTime() - from.getTime(), query.bucket);

      const described = query.keys.map((key) => {
        const channel = SENSOR_CHANNELS.find((candidate) => candidate.key === key);
        return channel
          ? { key, source: 'channel' as const, unit: channel.unit }
          : { key, source: 'param' as const, unit: null };
      });

      // The open map carries service fields and a tracker's own plumbing, so a
      // raw parameter is a manager's here as it is on `/state` and `/messages`
      // (apps/docs/docs/user-guide/vehicle-detail.md, "Data"). A channel chart stays open to all.
      const raw = described.filter((d) => d.source === 'param').map((d) => d.key);
      if (raw.length > 0 && !isManagerOrAbove(request)) {
        forbidden(`Manager access required for raw parameters: ${raw.join(', ')}`);
      }

      // Ignition on a trailer is the tractor's; it gets a series with no points.
      const sources: SeriesSource[] = described
        .filter((d) => !(d.key === 'ignition' && vehicle.assetClass === 'UNPOWERED'))
        .map((d) =>
          d.source === 'channel'
            ? { key: d.key, column: CHANNEL_COLUMNS[d.key] }
            : { key: d.key, sensor: d.key }
        );

      // One query per tracker that fed the vehicle in the window; the
      // segments are disjoint and ordered, so the buckets concatenate.
      const windows =
        sources.length > 0 ? await resolveIdentWindows(fastify.prisma, id, from, to) : [];
      const buckets = (
        await Promise.all(
          windows.map((w) =>
            fastify.telemetry.getSeriesByIdent(w.ident, sources, w.from, w.to, bucketSeconds)
          )
        )
      ).flat();

      return reply.send({
        vehicleId: vehicle.id,
        from: from.toISOString(),
        to: to.toISOString(),
        bucketSeconds,
        series: described.map((d) => ({
          ...d,
          points: buckets.flatMap((bucket) => {
            const stats = bucket.values[d.key];
            return stats ? [{ timestamp: bucket.timestamp, ...stats }] : [];
          }),
        })),
      });
    }
  );
}
