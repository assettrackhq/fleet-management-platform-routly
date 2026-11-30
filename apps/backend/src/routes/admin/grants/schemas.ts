import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../../lib/openapi/response.js';

/** Request and response shapes for `/v1/admin/grants`. */

const userIdField = z
  .string()
  .min(1)
  .describe('Id of a USER-role account in the caller organization.');
export const userIdParam = z.object({ userId: userIdField });
export const vehicleGrantBody = z.object({
  userId: userIdField,
  vehicleId: z.string().min(1).describe('Id of a vehicle in the caller organization.'),
});
export const groupGrantBody = z.object({
  userId: userIdField,
  groupId: z.string().min(1).describe('Id of a vehicle group in the caller organization.'),
});

// `createdAt` arrives already stringified — the handlers call `.toISOString()`
// before sending, unlike the Prisma-Date fields elsewhere.
const vehicleGrantSchema = z.looseObject({
  id: z.string(),
  vehicleId: z.string(),
  vehicle: z.looseObject({ id: z.string(), name: z.string(), plateNumber: z.string() }).nullable(),
  createdAt: isoDateTime(),
});

const groupGrantSchema = z.looseObject({
  id: z.string(),
  groupId: z.string(),
  group: z.looseObject({ id: z.string(), name: z.string() }).nullable(),
  createdAt: isoDateTime(),
});

export const grantUsersResponses = responseSchemas({
  200: z.looseObject({
    users: z.array(
      z.looseObject({ id: z.string(), name: z.string().nullable(), email: z.string() })
    ),
  }),
});

export const userGrantsResponses = responseSchemas({
  200: z.looseObject({
    userId: z.string(),
    vehicleGrants: z.array(vehicleGrantSchema),
    groupGrants: z.array(groupGrantSchema),
  }),
});

export const vehicleGrantCreateResponses = responseSchemas({
  201: z.looseObject({
    id: z.string(),
    userId: z.string(),
    vehicleId: z.string(),
    createdAt: isoDateTime(),
  }),
});

export const groupGrantCreateResponses = responseSchemas({
  201: z.looseObject({
    id: z.string(),
    userId: z.string(),
    groupId: z.string(),
    createdAt: isoDateTime(),
  }),
});
