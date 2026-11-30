import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';

/**
 * Response schemas, listed against `apps/frontend/src/lib/api/kpiCards.ts`: the
 * card rows carry `data` plus the caller's personal `layout`. Prisma rows also
 * carry `organizationId` and timestamps; those ride along unchecked (loose
 * objects pass through what they do not list) and are optional here so the
 * docs stay frontend-shaped.
 */
const kpiCardSchema = z.looseObject({
  id: z.string(),
  title: z.string(),
  config: z.record(z.string(), z.unknown()),
  position: z.number(),
  isActive: z.boolean(),
  organizationId: z.string().optional(),
  createdAt: isoDateTime().optional(),
  updatedAt: isoDateTime().optional(),
});

const boardSchema = z.looseObject({
  data: z.array(kpiCardSchema),
  layout: z.record(z.string(), z.unknown()).nullable(),
});

export const boardResponses = responseSchemas({ 200: boardSchema });
export const cardCreateResponses = responseSchemas({ 201: kpiCardSchema });
export const cardUpdateResponses = responseSchemas({ 200: kpiCardSchema });
