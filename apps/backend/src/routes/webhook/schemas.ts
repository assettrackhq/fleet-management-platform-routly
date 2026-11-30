import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';

/**
 * The runtime check for POST /webhook/:provider. Mirrors the hand-written
 * `response` below field-for-field — every count optional, because the
 * empty-batch 200 sends only `{ success, processed, events, errors }`.
 * Error statuses (400/404/500/503 `{ success, error }`) carry no schema and
 * are skipped by the check. The hand-written schema stays the documentation.
 */
export const webhookPostCheck = responseSchemas({
  200: z.looseObject({
    success: z.boolean(),
    processed: z.number().optional(),
    stored: z.number().optional(),
    skipped: z.number().optional(),
    events: z.number().optional(),
    errors: z.number().optional(),
    error: z.string().optional(),
  }),
  202: z.looseObject({
    success: z.boolean(),
    queued: z.number(),
    messageId: z.string(),
  }),
});

export const webhookTestResponses = responseSchemas({
  200: z.looseObject({
    status: z.string(),
    timestamp: isoDateTime(),
    message: z.string(),
  }),
});

/** Hand-written documentation of the POST /webhook/:provider responses. */
export const webhookPostResponse = {
  200: {
    type: 'object',
    description: 'Batch processed synchronously (or an empty batch).',
    properties: {
      success: { type: 'boolean' },
      processed: { type: 'number', description: 'Messages received and processed.' },
      stored: { type: 'number', description: 'Telemetry records stored.' },
      skipped: { type: 'number', description: 'Messages skipped (e.g. unknown device).' },
      events: { type: 'number', description: 'Events generated from the batch.' },
      errors: { type: 'number', description: 'Messages that failed processing.' },
    },
  },
  202: {
    type: 'object',
    description: 'Batch accepted into the ingestion buffer and processed asynchronously.',
    properties: {
      success: { type: 'boolean' },
      queued: { type: 'number', description: 'Messages queued.' },
      messageId: { type: 'string', description: 'Buffer message ID for the batch.' },
    },
  },
} as const;
