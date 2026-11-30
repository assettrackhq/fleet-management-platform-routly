import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  DEFAULT_SENSOR_CONFIG,
  getTrackerPreset,
  TRACKER_PRESETS,
} from '../../constants/trackerPresets.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { presetDetailResponses, presetListResponses, presetTypeParam } from './schemas.js';

/**
 * Response schemas for the 2 tracker-preset operations (see
 * `lib/openapi/response.ts` for the mechanism).
 *
 * No shared schema describes these shapes, so the catalogue the frontend
 * reads (`apps/frontend/src/lib/api/trackerPresets.ts`) is declared here: the
 * per-brand sensor summary on the list, the full mapping on the detail.
 */

// Preset type descriptions
const PRESET_DESCRIPTIONS: Record<string, { name: string; description: string; models: string[] }> =
  {
    teltonika: {
      name: 'Teltonika',
      description: 'For Teltonika FMB/FMC/FMM series GPS trackers',
      models: ['FMB120', 'FMB920', 'FMC130', 'FMM130', 'FMB140'],
    },
    queclink: {
      name: 'Queclink',
      description: 'For Queclink GL/GV series GPS trackers',
      models: ['GV55', 'GV65', 'GV75', 'GL300', 'GL320'],
    },
    concox: {
      name: 'Concox',
      description: 'For Concox GT/JV/AT series GPS trackers',
      models: ['GT06N', 'JV200', 'AT4', 'GT06E'],
    },
    ruptela: {
      name: 'Ruptela',
      description: 'For Ruptela FM-Pro4/FM-Eco4 series GPS trackers',
      models: ['FM-Pro4', 'FM-Eco4', 'HCV5', 'Pro5'],
    },
    custom: {
      name: 'Custom',
      description: 'Custom sensor configuration for other tracker types',
      models: [],
    },
  };

/**
 * Tracker Presets API routes
 */
/**
 * The tracker catalogue is the same for everyone.
 *
 * No `requireTenant`, deliberately: these are the compiled-in presets from
 * `constants/trackerPresets.ts`, with nothing read from the database and
 * nothing belonging to an organisation. The global auth hook still applies —
 * `/v1` is not in the `excludePaths` list — so a caller needs a session, they
 * just do not need to be attached to a fleet to read what a Teltonika sends.
 */
export default async function trackerPresetRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/tracker-presets
   * List all available tracker presets
   */
  fastify.get(
    '/v1/tracker-presets',
    {
      schema: {
        operationId: 'listTrackerPresets',
        summary: 'List tracker presets',
        description:
          "Returns the built-in GPS tracker presets (Teltonika, Queclink, Concox, Ruptela and a custom default), each with supported models and the source field and unit it maps for speed, mileage, fuel, ignition and voltages. The catalogue is the same for every organization and read-only; use a preset's mapping as a vehicle's channelConfig.",
        tags: ['tracker-presets'],
        response: presetListResponses.response,
      },
      config: { responseSchemas: presetListResponses.check },
    },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const presets = Object.entries(TRACKER_PRESETS).map(([type, config]) => {
        const meta = PRESET_DESCRIPTIONS[type] || PRESET_DESCRIPTIONS.custom;
        return {
          type,
          name: meta.name,
          description: meta.description,
          models: meta.models,
          sensors: {
            speed: config.speed ? { source: config.speed.source, unit: config.speed.unit } : null,
            mileage: config.mileage
              ? { source: config.mileage.source, unit: config.mileage.unit }
              : null,
            fuel: config.fuel ? { source: config.fuel.source, type: config.fuel.type } : null,
            ignition: config.ignition ? { source: config.ignition.source } : null,
            externalVoltage: config.externalVoltage
              ? { source: config.externalVoltage.source, unit: config.externalVoltage.unit }
              : null,
            batteryVoltage: config.batteryVoltage
              ? { source: config.batteryVoltage.source, unit: config.batteryVoltage.unit }
              : null,
          },
        };
      });

      // Add custom preset
      presets.push({
        type: 'custom',
        name: PRESET_DESCRIPTIONS.custom.name,
        description: PRESET_DESCRIPTIONS.custom.description,
        models: PRESET_DESCRIPTIONS.custom.models,
        sensors: {
          speed: DEFAULT_SENSOR_CONFIG.speed
            ? { source: DEFAULT_SENSOR_CONFIG.speed.source, unit: DEFAULT_SENSOR_CONFIG.speed.unit }
            : null,
          mileage: DEFAULT_SENSOR_CONFIG.mileage
            ? {
                source: DEFAULT_SENSOR_CONFIG.mileage.source,
                unit: DEFAULT_SENSOR_CONFIG.mileage.unit,
              }
            : null,
          fuel: DEFAULT_SENSOR_CONFIG.fuel
            ? { source: DEFAULT_SENSOR_CONFIG.fuel.source, type: DEFAULT_SENSOR_CONFIG.fuel.type }
            : null,
          ignition: DEFAULT_SENSOR_CONFIG.ignition
            ? { source: DEFAULT_SENSOR_CONFIG.ignition.source }
            : null,
          externalVoltage: DEFAULT_SENSOR_CONFIG.externalVoltage
            ? {
                source: DEFAULT_SENSOR_CONFIG.externalVoltage.source,
                unit: DEFAULT_SENSOR_CONFIG.externalVoltage.unit,
              }
            : null,
          batteryVoltage: DEFAULT_SENSOR_CONFIG.batteryVoltage
            ? {
                source: DEFAULT_SENSOR_CONFIG.batteryVoltage.source,
                unit: DEFAULT_SENSOR_CONFIG.batteryVoltage.unit,
              }
            : null,
        },
      });

      return reply.send({ presets });
    }
  );

  /**
   * GET /v1/tracker-presets/:type
   * Get a specific tracker preset configuration
   */
  fastify.get(
    '/v1/tracker-presets/:type',
    {
      schema: {
        operationId: 'getTrackerPreset',
        summary: 'Get a tracker preset',
        description:
          "Returns one preset with its full sensor mapping (config) ready to use as a vehicle's channelConfig. The type is case-insensitive; an unknown type returns the custom default rather than 404.",
        tags: ['tracker-presets'],
        ...requestSchemas({ params: presetTypeParam }),
        params: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              description: 'Preset type key as returned by listTrackerPresets, e.g. "teltonika".',
            },
          },
          required: ['type'],
        },
        response: presetDetailResponses.response,
      },
      config: { responseSchemas: presetDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { type } = presetTypeParam.parse(request.params);
      const config = getTrackerPreset(type);
      const meta = PRESET_DESCRIPTIONS[type.toLowerCase()] || PRESET_DESCRIPTIONS.custom;

      return reply.send({
        type: type.toLowerCase(),
        name: meta.name,
        description: meta.description,
        models: meta.models,
        config,
      });
    }
  );
}
