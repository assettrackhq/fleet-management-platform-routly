import { AssetClasses, patchOf } from '@routly/shared';
import { z } from 'zod';

const partnerIdField = z.string().min(1).describe('Partner id.');
export const partnerIdParam = z.object({ id: partnerIdField });
export const partnerDeviceParam = z.object({
  id: partnerIdField,
  deviceId: z.string().min(1).describe('Id of a device in the partner pool.'),
});

const slug = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9-]+$/, 'Lowercase letters, digits and hyphens only');

export const createPartnerSchema = z.object({
  name: z.string().min(1).max(255).describe('Display name of the partner.'),
  slug: slug.describe('Unique URL slug: lowercase letters, digits and hyphens, up to 100 chars.'),
  /** Null or absent makes an integrator; an id makes a sub-dealer under it. */
  parentId: z
    .string()
    .min(1)
    .optional()
    .nullable()
    .describe('Id of the parent integrator for a sub-dealer. Null or omitted makes an integrator.'),
  contactEmail: z
    .string()
    .email()
    .max(255)
    .optional()
    .nullable()
    .describe('Contact email address.'),
  notes: z
    .string()
    .max(2000)
    .optional()
    .nullable()
    .describe('Free-form internal notes, up to 2000 chars.'),
  isActive: z.boolean().optional().describe('Whether the partner is active.'),
});

export const updatePartnerSchema = patchOf(createPartnerSchema);

export const setCredentialSchema = z.object({
  /** A Flespi token. Never logged, never returned, never echoed in an error. */
  token: z
    .string()
    .min(16)
    .max(512)
    .describe('Flespi token, 16 to 512 chars. It is tested, then stored encrypted.'),
});

export const allocateSchema = z.object({
  organizationId: z
    .string()
    .min(1)
    .describe(
      'Customer organization to allocate into; must belong to this partner or one below it.'
    ),
  name: z.string().min(1).max(100).describe('Name of the vehicle created for the device.'),
  plateNumber: z.string().min(1).max(20).describe('Plate number of the vehicle, up to 20 chars.'),
  assetClass: z
    .enum(AssetClasses)
    .optional()
    .describe('Asset class of the vehicle. Omitted uses the database default.'),
  groupId: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .describe('Vehicle group in the target organization to place the vehicle in.'),
});

export const poolQuerySchema = z.object({
  /** `free`, `allocated`, or absent for both. */
  state: z
    .enum(['free', 'allocated'])
    .optional()
    .describe('Only free or only allocated devices. Omit for both.'),
  search: z
    .string()
    .max(200)
    .optional()
    .describe('Text matched against device name and identifier.'),
  organizationId: z
    .string()
    .min(1)
    .optional()
    .describe('Only devices allocated to this organization.'),
});
