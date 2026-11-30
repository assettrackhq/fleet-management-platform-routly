import { z } from 'zod';
import { responseSchemas } from '../../lib/openapi/response.js';

const sensorPresetSchema = z.looseObject({
  source: z.string(),
  unit: z.string().optional(),
  type: z.string().optional(),
});

const presetSensorsSchema = z.looseObject({
  speed: sensorPresetSchema.nullable(),
  mileage: sensorPresetSchema.nullable(),
  fuel: sensorPresetSchema.nullable(),
  ignition: z.looseObject({ source: z.string() }).nullable(),
  externalVoltage: sensorPresetSchema.nullable(),
  batteryVoltage: sensorPresetSchema.nullable(),
});

const trackerPresetItemSchema = z.looseObject({
  type: z.string(),
  name: z.string(),
  description: z.string(),
  models: z.array(z.string()),
  sensors: presetSensorsSchema,
});

export const presetListResponses = responseSchemas({
  200: z.looseObject({ presets: z.array(trackerPresetItemSchema) }),
});

const sensorChannelSchema = z.looseObject({
  source: z.string(),
  unit: z.string().optional(),
  type: z.string().optional(),
  invert: z.boolean().optional(),
});

const channelConfigSchema = z.looseObject({
  trackerType: z.string().optional(),
  speed: sensorChannelSchema.optional(),
  mileage: sensorChannelSchema.optional(),
  fuel: sensorChannelSchema.optional(),
  ignition: sensorChannelSchema.optional(),
  externalVoltage: sensorChannelSchema.optional(),
  batteryVoltage: sensorChannelSchema.optional(),
});

export const presetDetailResponses = responseSchemas({
  200: z.looseObject({
    type: z.string(),
    name: z.string(),
    description: z.string(),
    models: z.array(z.string()),
    config: channelConfigSchema,
  }),
});

export const presetTypeParam = z.object({
  type: z
    .string()
    .describe(
      'Preset type key as returned by listTrackerPresets, e.g. "teltonika", "queclink", "concox", "ruptela" or "custom". Case-insensitive; unknown types fall back to the custom default.'
    ),
});
