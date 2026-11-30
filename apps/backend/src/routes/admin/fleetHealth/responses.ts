import { VehicleResponseSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../../lib/openapi/response.js';

/** `ingestHealth.status()`, or null when the plugin is not registered. */
const ingestStatusSchema = z.looseObject({
  state: z.enum(['ok', 'stale', 'unknown']),
  lastMessageAt: isoDateTime().nullable(),
  secondsSinceLastMessage: z.number().nullable(),
  thresholdSeconds: z.number(),
  storedSinceStart: z.number(),
});

const deviceActivitySchema = z.looseObject({
  ident: z.string(),
  messages: z.number(),
  lastSeen: isoDateTime(),
  maxSpeed: z.number(),
});

export const fleetHealthResponses = responseSchemas({
  200: z.looseObject({
    ingest: ingestStatusSchema.nullable(),
    unclaimed: z.array(deviceActivitySchema),
    silent: z.array(
      z.looseObject({ id: z.string(), name: z.string(), ident: z.string().nullable() })
    ),
    freshness: z.array(
      z.looseObject({
        id: z.string(),
        name: z.string(),
        ident: z.string(),
        lastSeen: isoDateTime(),
        secondsSince: z.number(),
        messages: z.number(),
      })
    ),
    window: z.looseObject({ days: z.number(), since: isoDateTime() }),
    counts: z.looseObject({
      unclaimed: z.number(),
      silent: z.number(),
      reporting: z.number(),
    }),
  }),
});

/** The claimed row: the shared vehicle shape, extra Prisma columns stripped. */
export const fleetHealthClaimResponses = responseSchemas({ 201: VehicleResponseSchema });
