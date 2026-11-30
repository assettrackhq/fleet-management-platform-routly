import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';
import { maintenancePlanSchema } from './responses.js';

/** Response schemas for the plan templates and applying them. */

const maintenanceTemplateSchema = z.looseObject({
  id: z.string(),
  groupId: z.string().nullable(),
  group: z.looseObject({ id: z.string(), name: z.string() }).nullable(),
  name: z.string(),
  notes: z.string().nullable(),
  intervalKm: z.number().nullable(),
  intervalHours: z.number().nullable(),
  intervalDays: z.number().nullable(),
  leadKm: z.number().nullable(),
  leadHours: z.number().nullable(),
  leadDays: z.number().nullable(),
  isEnabled: z.boolean(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const templateResponses = responseSchemas({ 201: maintenanceTemplateSchema });
export const templateUpdateResponses = responseSchemas({ 200: maintenanceTemplateSchema });
export const templateListResponses = responseSchemas({
  200: z.looseObject({ data: z.array(maintenanceTemplateSchema) }),
});

const vehicleOutcome = z.looseObject({ vehicleId: z.string(), reason: z.string() });

/**
 * A bulk plan answer plus the vehicles left alone because they already
 * follow the template — applying twice is not two oil changes.
 */
export const templateApplyResponses = responseSchemas({
  201: z.looseObject({
    created: z.array(maintenancePlanSchema),
    failed: z.array(vehicleOutcome),
    skipped: z.array(vehicleOutcome),
  }),
});
