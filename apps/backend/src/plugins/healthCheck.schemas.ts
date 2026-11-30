import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../lib/openapi/response.js';

/**
 * Response schemas for the health probes (see `lib/openapi/response.ts` for
 * the mechanism). These replace the hand-written fragments that were here
 * before — same fields, plus the `ingest`/`services` the readiness probe has
 * always sent and the checks can now name.
 */

const healthStatusSchema = z.enum(['healthy', 'unhealthy', 'degraded']);

const livenessSchema = z.looseObject({
  status: healthStatusSchema,
  timestamp: isoDateTime(),
  version: z.string(),
  uptime: z.number(),
});

export const livenessResponses = responseSchemas({ 200: livenessSchema });

const dependencyCheckSchema = z.looseObject({
  status: z.enum(['healthy', 'unhealthy', 'skipped']),
  latencyMs: z.number(),
  error: z.string().optional(),
});

const ingestStatusSchema = z.looseObject({
  state: z.enum(['ok', 'stale', 'unknown']),
  lastMessageAt: isoDateTime().nullable(),
  secondsSinceLastMessage: z.number().nullable(),
  thresholdSeconds: z.number(),
  storedSinceStart: z.number(),
});

const readinessSchema = z.looseObject({
  status: healthStatusSchema,
  timestamp: isoDateTime(),
  version: z.string(),
  uptime: z.number(),
  checks: z.record(z.string(), dependencyCheckSchema).optional(),
  ingest: ingestStatusSchema.optional(),
  services: z
    .looseObject({
      geocoding: z
        .looseObject({
          isRunning: z.boolean(),
          tripsGeocoded: z.number(),
          queueSize: z.number(),
          errorCount: z.number(),
          lastRunAt: isoDateTime().nullable(),
        })
        .optional(),
    })
    .optional(),
});

export const readinessResponses = responseSchemas({ 200: readinessSchema, 503: readinessSchema });

const ingestResponseSchema = z.looseObject({
  state: z.enum(['ok', 'stale', 'unknown']),
  lastMessageAt: isoDateTime().nullable(),
  secondsSinceLastMessage: z.number().nullable(),
  thresholdSeconds: z.number(),
  storedSinceStart: z.number(),
  timestamp: isoDateTime(),
});

export const ingestResponses = responseSchemas({
  200: ingestResponseSchema,
  503: ingestResponseSchema,
});
