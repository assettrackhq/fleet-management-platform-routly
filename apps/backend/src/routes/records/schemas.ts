import { ReportRunSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';
import { RECORD_TYPES } from '../../services/records/targets.js';

/** URL segment naming a record: `trip`, `activity`, `event`, … */
export const recordTypeParam = z.object({
  type: z.enum(RECORD_TYPES).describe('What the note or timeline belongs to.'),
  id: z.string().describe('Record ID (UUID), as returned by its own endpoint.'),
});

export const noteIdParam = z.object({
  noteId: z.string().describe('Note ID (UUID), as returned by the notes endpoints.'),
});

/** Markdown, length-capped: a note is an annotation, not a document. */
export const noteBodySchema = z.object({
  body: z.string().trim().min(1).max(5000).describe('Markdown note body, 1-5000 characters.'),
});

const noteSchema = z.looseObject({
  id: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  body: z.string(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const notesResponses = responseSchemas({
  200: z.looseObject({ data: z.array(noteSchema) }),
});

export const noteResponses = responseSchemas({
  200: noteSchema,
  201: noteSchema,
});

const timelineItemSchema = z.looseObject({
  /** Stable within a page: `${kind}:${source}:${sourceId}`. */
  id: z.string(),
  kind: z.enum(['lifecycle', 'change', 'note', 'moment', 'runs']),
  at: isoDateTime(),
  actor: z
    .looseObject({
      type: z.string(),
      name: z.string().nullable(),
    })
    .nullable(),
  /** Plain English. A client with its own catalogue uses the fields below. */
  summary: z.string(),
  moment: z
    .enum(['trip-start', 'trip-end', 'activity', 'geofence-enter', 'geofence-exit'])
    .optional(),
  activityType: z.string().optional(),
  severity: z.string().optional(),
  geofenceName: z.string().optional(),
  changes: z.record(z.string(), z.looseObject({ from: z.unknown(), to: z.unknown() })).optional(),
  noteId: z.string().optional(),
  runId: z.string().optional(),
  requestedBy: ReportRunSchema.shape.requestedBy.optional(),
  status: z.string().optional(),
  trigger: z.string().optional(),
  durationMs: z.number().nullable().optional(),
});

export const timelineResponses = responseSchemas({
  200: z.looseObject({
    data: z.array(timelineItemSchema),
    /** Opaque; pass back as `cursor` for the next page. Null when exhausted. */
    nextCursor: z.string().nullable(),
  }),
});

export const timelineQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50).describe('Items per page, 1-200.'),
  cursor: z
    .string()
    .optional()
    .describe('Page cursor from the previous response; omit for the first page.'),
  kind: z
    .enum(['lifecycle', 'change', 'note', 'moment', 'runs'])
    .optional()
    .describe('Only items of this kind.'),
});
