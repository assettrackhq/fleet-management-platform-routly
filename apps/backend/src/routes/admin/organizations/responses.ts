import { z } from 'zod';
import { isoDateTime, paginatedResponse, responseSchemas } from '../../../lib/openapi/response.js';

/** Request shapes for the admin organizations routes (see `organizations.ts`). */
export const organizationIdParam = z.object({
  id: z.string().min(1).describe('Organization id.'),
});

/** Documentation only: the list handler reads these as raw strings. */
export const listOrganizationsQuery = z.object({
  page: z.string().optional().describe('1-based page number. Defaults to 1.'),
  limit: z.string().optional().describe('Page size, 1 to 100. Defaults to 20.'),
  search: z.string().optional().describe('Case-insensitive match on organization name or slug.'),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .describe('Filter by active flag. Omit to return both.'),
});

const nameField = z.string().min(1).max(255).describe('Display name of the organization.');
const slugPattern = /^[a-z0-9-]+$/;
const slugDescription = 'Unique URL slug: lowercase letters, digits and hyphens, up to 100 chars.';
const partnerIdDescription =
  'Id of the partner that sold the fleet, or null for none. Required before a device can be allocated in.';

const timezoneField = z
  .string()
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, 'Expected an IANA time zone')
  .describe('Organisation IANA time zone for scheduled reports, for example Europe/Stockholm.');

export const createOrganizationSchema = z.object({
  name: nameField,
  timezone: timezoneField.default('UTC'),
  slug: z.string().min(1).max(100).regex(slugPattern).describe(slugDescription),
  isActive: z
    .boolean()
    .optional()
    .default(true)
    .describe('Whether the organization is active. Defaults to true.'),
  /** Who sold them their fleet. Required before a device can be allocated in. */
  partnerId: z.string().min(1).optional().nullable().describe(partnerIdDescription),
});

export const updateOrganizationSchema = z.object({
  timezone: timezoneField.optional(),
  name: z.string().min(1).max(255).optional().describe('New display name.'),
  slug: z.string().min(1).max(100).regex(slugPattern).optional().describe(slugDescription),
  isActive: z.boolean().optional().describe('Activate or deactivate the organization.'),
  partnerId: z.string().min(1).optional().nullable().describe(partnerIdDescription),
});

/** Response shapes for the admin organizations routes (see `organizations.ts`). */
const orgPartnerRefSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
});

const orgBaseSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  timezone: z.string(),
  isActive: z.boolean(),
  partnerId: z.string().nullable(),
  partner: orgPartnerRefSchema.nullable(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

const orgListItemSchema = orgBaseSchema.extend({
  stats: z.looseObject({
    users: z.number(),
    vehicles: z.number(),
    drivers: z.number(),
    geofences: z.number(),
  }),
});

const orgDetailSchema = orgBaseSchema.extend({
  stats: z.looseObject({
    users: z.number(),
    vehicles: z.number(),
    drivers: z.number(),
    geofences: z.number(),
    groups: z.number(),
    geofenceGroups: z.number(),
  }),
});

export const orgListResponses = responseSchemas({ 200: paginatedResponse(orgListItemSchema) });
export const orgDetailResponses = responseSchemas({ 200: orgDetailSchema });
export const orgCreateResponses = responseSchemas({ 201: orgBaseSchema });
export const orgUpdateResponses = responseSchemas({ 200: orgBaseSchema });
