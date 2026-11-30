import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../../lib/openapi/response.js';
import { sensorDefinitionsSchema } from '../../../services/sensors/definitions.js';

/** The families the presets already know. `custom` is for anything wired by hand. */
export const TRACKER_TYPES = ['teltonika', 'queclink', 'concox', 'ruptela', 'custom'] as const;

export const trackerParam = z.object({
  trackerType: z
    .enum(TRACKER_TYPES)
    .describe('Tracker family: teltonika, queclink, concox, ruptela or custom.'),
});

export const saveBody = z.object({
  definitions: sensorDefinitionsSchema.describe(
    'Sensor definitions by sensor name: where each reading comes from in the raw message.'
  ),
  /**
   * True edits the mapping every fleet inherits. Super admin only — a mistake
   * here reaches every organisation running that hardware.
   */
  system: z
    .boolean()
    .default(false)
    .describe(
      'True edits the system mapping every organization inherits; SUPER_ADMIN only. Default false edits the organization mapping.'
    ),
});

export const previewBody = z.object({
  definitions: sensorDefinitionsSchema.describe('Sensor definitions to try; nothing is saved.'),
  /** A raw message, as the provider sent it. */
  rawData: z
    .record(z.string(), z.unknown())
    .describe('Raw tracker message, as the provider sent it.'),
});

/** One rung of the merge: the select the list reads (no id, no createdAt). */
const mappingRefSchema = z.looseObject({
  trackerType: z.string(),
  organizationId: z.string().nullable().optional(),
  definitions: z.record(z.string(), z.unknown()).optional(),
  updatedAt: isoDateTime().optional(),
});

export const sensorMappingsListResponses = responseSchemas({
  200: z.looseObject({
    data: z.array(
      z.looseObject({
        trackerType: z.string(),
        system: mappingRefSchema.nullable().optional(),
        organization: mappingRefSchema.nullable().optional(),
      })
    ),
  }),
});

/** The saved row: the full Prisma `SensorMapping`. */
export const sensorMappingSaveResponses = responseSchemas({
  200: z.looseObject({
    id: z.string(),
    trackerType: z.string(),
    organizationId: z.string().nullable(),
    definitions: z.record(z.string(), z.unknown()),
    createdAt: isoDateTime(),
    updatedAt: isoDateTime(),
  }),
});

export const sensorMappingPreviewResponses = responseSchemas({
  200: z.looseObject({
    data: z.array(
      z.looseObject({
        name: z.string(),
        /** Whatever the definition read: scalar, object, or null when unmapped. */
        value: z.unknown().nullable().optional(),
      })
    ),
  }),
});
