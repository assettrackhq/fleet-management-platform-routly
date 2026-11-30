import { API_SCOPES } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, listResponse, responseSchemas } from '../../../lib/openapi/response.js';

/** Request shapes and the row projection for `/v1/admin/api-keys`. */

export const RANK: Record<string, number> = { USER: 0, MANAGER: 1, ADMIN: 2, SUPER_ADMIN: 3 };

const scopeSchema = z.enum(API_SCOPES);

export const createBody = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .describe('A label for people reading the key list, e.g. "Nightly ERP export".'),
  /** At most the creator's own role; checked in the handler rather than trusted. */
  role: z
    .enum(['USER', 'MANAGER', 'ADMIN'])
    .default('USER')
    .describe('The role the key acts with. At most the role of the person issuing it.'),
  scopes: z
    .array(scopeSchema)
    .min(1)
    .default(['read'])
    .describe(
      'What the key may do on top of its role. read: GET requests. write: any other method. ' +
        'commands: send device commands (needs MANAGER). commands:control: immobiliser, outputs, ' +
        'reboot and raw text, with an Idempotency-Key (needs ADMIN). admin: /v1/admin, and writes to ' +
        '/v1/analysis-profiles, /v1/devices, /v1/device-types, /v1/trips/recalculations and ' +
        '/v1/fuel/recalculations (needs ADMIN).'
    ),
  /** ISO timestamp. Absent means it does not expire on its own. */
  expiresAt: z
    .string()
    .datetime()
    .optional()
    .describe('ISO-8601 expiry, in the future. Absent means the key does not expire on its own.'),
});

export const apiKeyParams = z.object({ id: z.string().uuid().describe('API key id') });

/** The row as `presentApiKey()` flattens it: creator on the row, never a digest. */
const apiKeySchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  prefix: z.string().describe('The first characters of the token, to recognise it by.'),
  role: z.string(),
  scopes: z.array(scopeSchema).describe('What the key may do on top of its role.'),
  createdById: z.string(),
  createdByEmail: z.string(),
  createdByName: z.string().nullable(),
  lastUsedAt: isoDateTime().nullable(),
  expiresAt: isoDateTime().nullable(),
  revokedAt: isoDateTime().nullable(),
  createdAt: isoDateTime(),
});

export const apiKeyListResponses = responseSchemas({ 200: listResponse(apiKeySchema) });

export const apiKeyCreateResponses = responseSchemas({
  201: apiKeySchema.extend({
    token: z.string().describe('The secret. Returned here once and never again.'),
  }),
});

type KeyRow = {
  createdBy: { email: string; name: string | null };
  [key: string]: unknown;
};

/** Flattens the creator onto the row, and never carries a digest outwards. */
export function presentApiKey(row: KeyRow) {
  const { createdBy, ...rest } = row;
  return { ...rest, createdByEmail: createdBy.email, createdByName: createdBy.name };
}
