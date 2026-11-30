import { z } from 'zod';

export const idParam = z.object({
  id: z.string().min(1).describe('Webhook subscription id.'),
});

export const deliveriesQuery = z.object({
  cursor: z
    .string()
    .optional()
    .describe('Opaque nextCursor from the preceding page. Omit for the first.'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(200)
    .default(50)
    .describe('Page size, 1-200. Defaults to 50.'),
});

/** The same query for Ajv, which coerces `limit` and applies its default. */
export const deliveriesQuerystring = {
  type: 'object',
  properties: {
    cursor: {
      type: 'string',
      description: 'Opaque nextCursor from the preceding page. Omit for the first.',
    },
    limit: { type: 'number', default: 50, description: 'Page size, 1-200. Defaults to 50.' },
  },
} as const;

const urlSchema = z
  .string()
  .url()
  .refine((u) => /^https?:\/\//i.test(u), { message: 'url must be http(s)' });

const headersSchema = z.record(z.string(), z.string());
const eventTypeFiltersSchema = z.array(z.string().min(1));

export const createBody = z.object({
  url: urlSchema.describe('HTTPS (or HTTP) endpoint that receives the events.'),
  secret: z
    .string()
    .min(1)
    .optional()
    .describe('Signing secret. Generated when omitted; returned in full only on create.'),
  eventTypeFilters: eventTypeFiltersSchema
    .optional()
    .describe('Event type codes to deliver. Empty or omitted delivers every event.'),
  headers: headersSchema.optional().describe('Extra HTTP headers sent with every delivery.'),
  isEnabled: z.boolean().optional().describe('Whether deliveries are sent. Defaults to true.'),
});

export const updateBody = z
  .object({
    url: urlSchema.optional().describe('New endpoint URL.'),
    eventTypeFilters: eventTypeFiltersSchema.optional().describe('Replacement event type codes.'),
    headers: headersSchema.optional().describe('Replacement extra HTTP headers.'),
    isEnabled: z.boolean().optional().describe('Enable or pause deliveries.'),
    rotateSecret: z
      .boolean()
      .optional()
      .describe('Generate a new signing secret; it is returned once in the response.'),
  })
  .refine((b) => Object.keys(b).length > 0, { message: 'No fields to update' });
