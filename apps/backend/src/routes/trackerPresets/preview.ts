import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { DEFAULT_SENSOR_CONFIG } from '../../constants/trackerPresets.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';
import { normalizeFlespiMessage } from '../../services/telemetry-providers/flespi/normalizer.js';
import type { RawMessage } from '../../services/telemetry-providers/types.js';
import type { SensorConfig } from '../../types/index.js';

/**
 * Run one raw device message through the normalizer and show what comes out.
 *
 * Assigning a sensor mapping to a vehicle is otherwise done blind: pick a
 * preset, wait, and find out from the absence of trips whether the fields
 * lined up. A vehicle with no mapping would receive `{}`, and the normalizer
 * returns null for every field whose config is absent — speed, ignition, fuel,
 * mileage and voltages all silently dropped, only coordinates surviving.
 *
 * The normalizer is pure, so answering this costs a function call and no state.
 * Nothing is stored and nothing is ingested: this is a calculator for the
 * person configuring a device.
 */

const previewSchema = z.object({
  /** One raw provider message, as it arrives on the webhook. */
  message: z
    .record(z.string(), z.unknown())
    .describe(
      'One raw device message exactly as the telemetry provider delivers it (JSON object).'
    ),
  /** The mapping to try. Omit or pass `{}` to see what the default does. */
  channelConfig: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      'Channel mapping to try (speed, mileage, fuel, ignition and voltages). Omit or pass {} to see what the default mapping produces.'
    ),
});

/**
 * Response schema for the preview (see `lib/openapi/response.ts`). Both
 * outcomes share one loose shape: the failure carries a reason with no
 * readings, the success carries the readings with counts. Every field the
 * frontend reads (`apps/frontend/src/lib/api/trackerPresets.ts`) is listed.
 */
const previewResponses = responseSchemas({
  200: z.looseObject({
    ok: z.boolean(),
    reason: z.string().optional(),
    ident: z.string().nullable().optional(),
    timestamp: isoDateTime().optional(),
    fields: z.array(
      z.looseObject({
        name: z.string(),
        value: z.unknown(),
        /** False means the mapping produced nothing for this field. */
        mapped: z.boolean(),
      })
    ),
    unmappedCount: z.number().optional(),
  }),
});

/** Fields the normalizer produces that a person configuring a device cares about. */
const REPORTED = [
  'speed',
  'ignition',
  'fuelLevel',
  'mileage',
  'externalVoltage',
  'batteryVoltage',
  'lat',
  'lon',
  'course',
  'satellites',
  'hdop',
  'movement',
  'driverKey',
] as const;

export default async function trackerPreviewRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/tracker-presets/preview',
    {
      preHandler: [fastify.requireManager],
      schema: {
        ...requestSchemas({ body: previewSchema }),
        operationId: 'previewTrackerMapping',
        summary: 'Preview a tracker sensor mapping',
        description:
          'Dry run: runs one raw device message through the normalizer with the given channelConfig (or the default when omitted) and returns what each field (speed, ignition, fuel, mileage, voltages, position) would become and whether it mapped. Nothing is stored or ingested. Requires MANAGER role or above.',
        tags: ['tracker-presets'],
        response: previewResponses.response,
      },
      config: { responseSchemas: previewResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = previewSchema.parse(request.body);

      const config =
        body.channelConfig && Object.keys(body.channelConfig).length > 0
          ? (body.channelConfig as SensorConfig)
          : DEFAULT_SENSOR_CONFIG;

      const normalized = normalizeFlespiMessage(body.message as RawMessage, config);

      if (!normalized) {
        return reply.send({
          ok: false,
          // The normalizer rejects a message it cannot place in time or space,
          // which is a different failure from a field that did not map.
          reason: 'The message has no usable identity or timestamp',
          fields: [],
        });
      }

      const fields = REPORTED.map((name) => {
        const value = normalized[name as keyof typeof normalized];
        return {
          name,
          value: value ?? null,
          /** False means the mapping produced nothing for this field. */
          mapped: value !== null && value !== undefined,
        };
      });

      return reply.send({
        ok: true,
        ident: normalized.ident ?? null,
        timestamp: normalized.timestamp,
        fields,
        unmappedCount: fields.filter((field) => !field.mapped).length,
      });
    }
  );
}
