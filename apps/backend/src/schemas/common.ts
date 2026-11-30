import { z } from 'zod';

// ============================================
// Pagination Schemas
// ============================================

/**
 * The largest page for a collection a client has to hold all of.
 *
 * The fleet screen draws every vehicle on a map, filters them in memory and
 * counts them by status, so a page of them is not a smaller answer but a wrong
 * one — it has to fetch the lot. At a hundred a fleet of a thousand cost ten
 * round trips, each paying for its own pair of ClickHouse scans; the position
 * and stats lookups are bulk, so one page of a thousand is cheaper than ten of
 * a hundred, not dearer.
 *
 * Feeds — events, fuel, anything read by scrolling — keep the smaller default.
 * Nobody needs their thousandth row before they have read the tenth.
 */
export const COLLECTION_MAX_LIMIT = 1000;

/**
 * Create a pagination schema with configurable defaults
 */
export function createPaginationSchema(
  defaults: { page?: number; limit?: number; maxLimit?: number } = {}
) {
  const { page = 1, limit = 20, maxLimit = 100 } = defaults;
  return z.object({
    page: z.coerce.number().int().positive().default(page),
    limit: z.coerce.number().int().min(1).max(maxLimit).default(limit),
  });
}

/** Standard pagination schema (page 1, limit 20, max 100) */
export const paginationSchema = createPaginationSchema();

// ============================================
// Date Schemas
// ============================================

/**
 * Optional date string that validates format
 */
export const dateSchema = z
  .string()
  .optional()
  .refine((value) => !value || !Number.isNaN(new Date(value).getTime()), {
    message: 'Invalid date',
  });

/**
 * Date range validation helper
 */
function validateDateRange(from: string, to: string, maxDays: number): boolean {
  const fromDate = new Date(from);
  const toDate = new Date(to);
  const diffMs = toDate.getTime() - fromDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays <= maxDays && diffDays >= 0;
}

/**
 * Base date range schema (without refinement, can be extended)
 */
export const baseDateRangeSchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
});

/**
 * Add date range validation to an extended schema
 */
export function withDateRangeValidation<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  maxDays: number = 90
) {
  return schema.refine(
    (data) => {
      const { from, to } = data as { from: string; to: string };
      return validateDateRange(from, to, maxDays);
    },
    {
      message: `Date range must not exceed ${maxDays} days`,
      path: ['to'],
    }
  );
}

// ============================================
// Query Flags
// ============================================

/**
 * An optional `true`/`false` query flag.
 *
 * Not `z.coerce.boolean()`: that reads any non-empty string as true, so
 * `?active=false` meant true. `stringbool` reads `false`/`0`/`no`/`off` as
 * false and refuses anything it does not know. A route whose own Ajv
 * querystring already coerced the flag hands Zod a boolean, which passes
 * through. Documented as the boolean it means.
 *
 * A flag with a default takes `.prefault(value)`, not `.default(value)`: Zod
 * leaves a `default` behind a preprocess out of the input JSON Schema, so the
 * contract would lose it. Both parse the same.
 */
export function queryBoolean(description: string) {
  return z
    .preprocess((value) => (typeof value === 'boolean' ? String(value) : value), z.stringbool())
    .optional()
    .meta({ type: 'boolean', description });
}

/**
 * Active-state slugs to filter by: `state=a,b`, the comma list every list
 * parameter here takes. A repeated `state=a&state=b` reads the same, so a
 * link built either way filters; one slug is a list of one, as it always was.
 * Documented as the comma-separated string the API takes.
 */
export function queryStateList(description: string) {
  return z
    .preprocess(
      (value) => (Array.isArray(value) ? value.join(',') : value),
      z
        .string()
        .transform((value) =>
          value
            .split(',')
            .map((slug) => slug.trim())
            .filter(Boolean)
        )
        .pipe(z.array(z.string().min(1).max(64)).min(1).max(20))
    )
    .optional()
    .describe(description);
}

/**
 * The same parameter for a route's Ajv querystring, which runs first: a
 * repeated key arrives as an array, and a bare `type: 'string'` refused it.
 */
export const stateListAjv = {
  anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
} as const;

// ============================================
// Search Schemas
// ============================================

/** Search query schema */
export const searchSchema = z.object({
  search: z.string().optional(),
});

// ============================================
// Path Param Schemas
// ============================================

/**
 * `{ id }` for a UUID-identified row, with the route's own description.
 *
 * Half the routes declared their own copy — same validation, different
 * sentence for the API document. One factory keeps the validation single
 * while each route keeps its docs.
 */
export function idParam(description: string) {
  return z.object({ id: z.string().uuid().describe(description) });
}
