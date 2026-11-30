import { PartnerProvider } from '@prisma/client';
import { VehicleResponseSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, listResponse, responseSchemas } from '../../../lib/openapi/response.js';

/**
 * Response schemas for the partner-pool operations (tree, credentials,
 * inventory, allocation — see `lib/openapi/response.ts` for the mechanism).
 *
 * Every schema is a `z.looseObject` listing the fields the console reads; the
 * selects in the handlers (`partnerSelect`, `deviceSelect`) decide what is
 * actually sent. Dates are ISO strings, never `z.date()`.
 */

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

const partnerRowSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  parentId: z.string().nullable(),
  contactEmail: z.string().nullable(),
  notes: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

/** The hint and the last check — never the ciphertext, which has no endpoint. */
const credentialHintSchema = z.looseObject({
  hint: z.string(),
  // Absent on the flat list, whose select stops at hint + last check.
  provider: z.enum(PartnerProvider).optional(),
  lastCheckedAt: isoDateTime().nullable(),
  lastCheckOk: z.boolean().nullable(),
  lastCheckError: z.string().nullable(),
});

const poolChannelRefSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  protocolName: z.string().nullable(),
  isActive: z.boolean(),
});

const poolOrgRefSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
});

const poolVehicleRefSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  plateNumber: z.string(),
  isActive: z.boolean(),
});

/** One pool row (`deviceSelect`), plus `lastSeenAt` on the devices listing. */
const partnerDeviceSchema = z.looseObject({
  id: z.string(),
  providerDeviceId: z.string(),
  ident: z.string().nullable(),
  name: z.string(),
  deviceTypeName: z.string().nullable(),
  phone: z.string().nullable(),
  syncedAt: isoDateTime(),
  allocatedAt: isoDateTime().nullable(),
  organizationId: z.string().nullable(),
  vehicleId: z.string().nullable(),
  channel: poolChannelRefSchema.nullable(),
  organization: poolOrgRefSchema.nullable(),
  vehicle: poolVehicleRefSchema.nullable(),
  lastSeenAt: isoDateTime().nullable().optional(),
});

// ---------------------------------------------------------------------------
// POST …/allocate (201), POST …/deallocate (200)
// ---------------------------------------------------------------------------

export const allocateDeviceResponses = responseSchemas({
  201: z.looseObject({ device: partnerDeviceSchema, vehicle: VehicleResponseSchema }),
});

export const deallocateDeviceResponses = responseSchemas({
  200: z.looseObject({
    deviceId: z.string(),
    vehicleId: z.string(),
    deactivated: z.boolean(),
  }),
});

// ---------------------------------------------------------------------------
// PUT …/credential (200), POST …/credential/test (200)
// ---------------------------------------------------------------------------

export const setCredentialResponses = responseSchemas({ 200: credentialHintSchema });

export const testCredentialResponses = responseSchemas({
  200: z.looseObject({
    ok: z.boolean(),
    error: z.string().nullable(),
    tokenOwnerId: z.string(),
    isInherited: z.boolean(),
  }),
});

// ---------------------------------------------------------------------------
// GET …/channels, POST …/sync, GET …/devices
// ---------------------------------------------------------------------------

const poolChannelSchema = z.looseObject({
  id: z.string(),
  providerChannelId: z.string(),
  name: z.string(),
  protocolName: z.string().nullable(),
  isActive: z.boolean(),
  syncedAt: isoDateTime(),
  devices: z.number(),
});

export const partnerChannelsResponses = responseSchemas({
  200: listResponse(poolChannelSchema),
});

const syncResultSchema = z.looseObject({
  channels: z.number(),
  devices: z.number(),
  removed: z.number(),
  tokenOwnerId: z.string(),
  isInherited: z.boolean(),
});

export const syncInventoryResponses = responseSchemas({ 200: syncResultSchema });

export const partnerDevicesResponses = responseSchemas({
  200: listResponse(partnerDeviceSchema),
});

// ---------------------------------------------------------------------------
// GET /v1/admin/partners, GET /:id, POST, PATCH (tree)
// ---------------------------------------------------------------------------

const partnerListItemSchema = partnerRowSchema.extend({
  credential: credentialHintSchema.nullable(),
  stats: z.looseObject({
    children: z.number(),
    channels: z.number(),
    devices: z.number(),
    allocated: z.number(),
    organizations: z.number(),
  }),
});

export const partnerListResponses = responseSchemas({
  200: listResponse(partnerListItemSchema),
});

const partnerDetailOrgSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  isActive: z.boolean(),
  partner: z.looseObject({ id: z.string(), name: z.string() }),
  isOwn: z.boolean(),
  stats: z.looseObject({ vehicles: z.number(), users: z.number() }),
});

const partnerDetailSchema = partnerRowSchema.extend({
  credential: credentialHintSchema.nullable(),
  children: z.array(partnerRowSchema),
  organizations: z.array(partnerDetailOrgSchema),
  // Null when nobody in the chain holds a token; otherwise who holds it.
  tokenHolder: z.looseObject({ id: z.string(), name: z.string() }).nullable(),
  stats: z.looseObject({
    devices: z.number(),
    free: z.number(),
    allocated: z.number(),
  }),
});

export const partnerDetailResponses = responseSchemas({ 200: partnerDetailSchema });

export const partnerCreateResponses = responseSchemas({ 201: partnerRowSchema });

export const partnerUpdateResponses = responseSchemas({ 200: partnerRowSchema });
