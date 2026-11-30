import { z } from 'zod';
import { responseSchemas } from '../../../lib/openapi/response.js';
import {
  OFFLINE_THRESHOLD_MINUTES_MAX,
  OFFLINE_THRESHOLD_MINUTES_MIN,
  TOGGLEABLE_MODULES,
} from '../../../services/settings.js';

export const statusSettingsSchema = z.object({
  offlineThresholdMinutes: z
    .number()
    .int()
    .min(OFFLINE_THRESHOLD_MINUTES_MIN)
    .max(OFFLINE_THRESHOLD_MINUTES_MAX)
    .describe(
      `Minutes without a position before a vehicle counts as offline, ${OFFLINE_THRESHOLD_MINUTES_MIN} to ${OFFLINE_THRESHOLD_MINUTES_MAX}.`
    ),
});

export const modulesSettingsSchema = z.object(
  Object.fromEntries(
    TOGGLEABLE_MODULES.map((module) => [
      module,
      z
        .boolean()
        .optional()
        .describe(`true switches the ${module} module on, false switches it off.`),
    ])
  )
);

export const fuelSettingsSchema = z.object({
  pricePerLiter: z
    .number()
    .min(0)
    .describe('Fuel price per liter in the given currency, 0 or more.'),
  currency: z
    .string()
    .min(1)
    .max(8)
    .describe('Currency code of the price, for example EUR (up to 8 chars).'),
});

// The read answers carry the fleet value next to the default, so the panel can
// say "custom" without keeping its own copy of the defaults. The writes answer
// with what was stored (plus a message), not with the read shape.
const moduleSettingsResponseSchema = z.looseObject({
  modules: z.array(z.string()),
  enabled: z.record(z.string(), z.boolean()),
});

export const moduleSettingsResponses = responseSchemas({ 200: moduleSettingsResponseSchema });

const statusReadResponseSchema = z.looseObject({
  offlineThresholdMinutes: z.number(),
  defaultOfflineThresholdMinutes: z.number(),
  isCustom: z.boolean(),
});

export const statusReadResponses = responseSchemas({ 200: statusReadResponseSchema });

const statusWriteResponseSchema = z.looseObject({
  offlineThresholdMinutes: z.number(),
  message: z.string(),
});

export const statusWriteResponses = responseSchemas({ 200: statusWriteResponseSchema });

const fuelReadResponseSchema = z.looseObject({
  pricePerLiter: z.number(),
  currency: z.string(),
  defaultPricePerLiter: z.number(),
  defaultCurrency: z.string(),
  isCustom: z.boolean(),
});

export const fuelReadResponses = responseSchemas({ 200: fuelReadResponseSchema });

const fuelWriteResponseSchema = z.looseObject({
  pricePerLiter: z.number(),
  currency: z.string(),
  message: z.string(),
});

export const fuelWriteResponses = responseSchemas({ 200: fuelWriteResponseSchema });
