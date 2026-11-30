import { EVENT_DOMAINS } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';

/**
 * Response schemas, listed against `apps/frontend/src/lib/api/analysisProfiles.ts`.
 *
 * `effective`/`defaults`/`config` are the kind's whole profile object (trip,
 * scoring, alerts, calculators) — opaque JSON here, owned by the layer
 * schemas. The profile rows are raw Prisma rows: `kind` is the upper-case DB
 * spelling (`TRIP`, not `trip`), and `organizationId`/`groupId`/`vehicleId`
 * say which scope the row belongs to.
 */
const profileRowSchema = z.looseObject({
  id: z.string(),
  kind: z.string(),
  scope: z.string(),
  organizationId: z.string().nullable(),
  groupId: z.string().nullable(),
  vehicleId: z.string().nullable(),
  name: z.string().nullable(),
  config: z.record(z.string(), z.unknown()),
  version: z.number(),
  isActive: z.boolean(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

const profileConfigSchema = z.record(z.string(), z.unknown());

const profileListSchema = z.looseObject({
  kind: z.string(),
  defaults: profileConfigSchema,
  effective: profileConfigSchema,
  profiles: z.array(profileRowSchema),
});

const resolvedProfileSchema = z.looseObject({
  kind: z.string(),
  vehicleId: z.string(),
  config: profileConfigSchema,
  appliedLayerIds: z.array(z.string()),
  isDefault: z.boolean(),
});

const alertEffectSchema = z.looseObject({
  triggerConfig: z.record(z.string(), z.unknown()),
  isEnabled: z.boolean(),
});

const alertSettingSchema = z.looseObject({
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  domain: z.enum(EVENT_DOMAINS),
  triggerType: z.string(),
  severity: z.string(),
  effective: alertEffectSchema,
  defaults: alertEffectSchema,
  isCustomised: z.boolean(),
});

export const profileListResponses = responseSchemas({ 200: profileListSchema });
export const resolvedProfileResponses = responseSchemas({ 200: resolvedProfileSchema });
export const alertSettingsResponses = responseSchemas({
  200: z.looseObject({ alerts: z.array(alertSettingSchema) }),
});
export const upsertProfileResponses = responseSchemas({ 200: profileRowSchema });
export const deleteProfileResponses = responseSchemas({
  200: z.looseObject({ deleted: z.boolean() }),
});
