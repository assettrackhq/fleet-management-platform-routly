import type { z } from 'zod';
import { validationError } from '../../utils/httpErrors.js';

/**
 * Resolve date range from various input formats
 */
export function resolveDateRange(params: { date?: string; from?: string; to?: string }): {
  from?: Date;
  to?: Date;
} {
  if (params.date) {
    const base = new Date(params.date);
    if (Number.isNaN(base.getTime())) {
      return {};
    }
    const start = new Date(base);
    start.setHours(0, 0, 0, 0);

    const endExclusive = new Date(start);
    endExclusive.setDate(endExclusive.getDate() + 1);

    const endInclusive = new Date(endExclusive.getTime() - 1);

    return { from: start, to: endInclusive };
  }

  return {
    from: params.from ? new Date(params.from) : undefined,
    to: params.to ? new Date(params.to) : undefined,
  };
}

/**
 * Parse and validate query with Zod schema
 * BUG-025 fix: Return type corrected from T | null to T (validationError throws, never returns null)
 */
export function parseQuery<T>(schema: z.ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload);
  if (!result.success) {
    validationError(
      result.error.issues.map((issue) => issue.message).join('; '),
      result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
        code: issue.code,
      }))
    );
  }
  return result.data;
}
