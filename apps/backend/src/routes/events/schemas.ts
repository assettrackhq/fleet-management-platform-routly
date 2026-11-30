import { EventDomainSchema } from '@routly/shared';
import { z } from 'zod';
import { dateSchema, paginationSchema, queryBoolean } from '../../schemas/common.js';

// Date-time schema (same validation as dateSchema)
const dateTimeSchema = dateSchema;

const FROM = 'Start of the range, inclusive: ISO 8601 UTC (matches event time).';
const TO = 'End of the range, inclusive: ISO 8601 UTC (matches event time).';
const DATE =
  'A single calendar day, YYYY-MM-DD; when set it replaces `from` and `to`. The day starts at 00:00 in the server time zone.';

// Date range validation refinement
const dateRangeRefinement = (value: { from?: string; to?: string }, ctx: z.RefinementCtx) => {
  if (value.from && value.to) {
    const fromDate = new Date(value.from);
    const toDate = new Date(value.to);
    if (fromDate.getTime() > toDate.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: '"from" must be before "to"',
        path: ['from'],
      });
    }
  }
};

export const eventQuerySchema = paginationSchema
  .extend({
    page: paginationSchema.shape.page.describe('Page number, 1-based. Default 1.'),
    limit: paginationSchema.shape.limit.describe('Events per page, 1-100. Default 20.'),
    vehicleId: z
      .string()
      .optional()
      .describe('Only events of this vehicle (ID). Ignored on /v1/vehicles/{id}/events.'),
    type: z
      .string()
      .optional()
      .describe('Only this event type slug, for example TRIP_END. See listEventTypes.'),
    // `.meta()` only reaches the document: this schema still accepts any
    // Date-parseable string. The routes' own JSON querystring (kept from before
    // the generated docs) is what requires a date-time, at the Ajv step.
    from: dateTimeSchema.meta({ format: 'date-time' }).describe(FROM),
    to: dateTimeSchema.meta({ format: 'date-time' }).describe(TO),
    types: z
      .string()
      .optional()
      .describe('Only these event types: comma-separated slugs. Ignored when `type` is set.'),
    date: dateSchema.meta({ format: 'date' }).describe(DATE),
  })
  .superRefine(dateRangeRefinement);

export const summaryQuerySchema = z
  .object({
    vehicleId: z.string().optional().describe('Only events of this vehicle (ID).'),
    from: dateTimeSchema.meta({ format: 'date-time' }).describe(FROM),
    to: dateTimeSchema.meta({ format: 'date-time' }).describe(TO),
    date: dateSchema.meta({ format: 'date' }).describe(DATE),
  })
  .superRefine(dateRangeRefinement);

export const eventTypesQuerySchema = z.object({
  domain: EventDomainSchema.optional().describe('Only types of this domain.'),
  search: z.string().optional().describe('Case-insensitive text found in the type name or slug.'),
  isActive: queryBoolean('Only enabled (true) or disabled (false) types. Default true.').prefault(
    true
  ),
});

export const vehicleIdParam = z.object({
  id: z.string().describe('Vehicle ID.'),
});

export const eventIdParam = z.object({
  id: z.string().describe('Event ID, from an event list.'),
});
