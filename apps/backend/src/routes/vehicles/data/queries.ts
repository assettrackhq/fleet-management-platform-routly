import { MAX_MESSAGE_FILTERS, parseMessageFilters } from '@routly/shared';
import { z } from 'zod';

/**
 * Request schemas for the vehicle data routes: state, message log, series.
 */

/** A raw parameter name as `openSensors` stores it: `can.engine.rpm`, `din1`, `io_239`. */
const PARAM_KEY = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/;

const isoDateTime = (what: string) =>
  z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), `Invalid ${what} date`)
    .transform((v) => new Date(v));

/** Comma-separated keys, de-duplicated, in the order asked. */
const keyList = (max: number) =>
  z
    .string()
    .transform((value) => [
      ...new Set(
        value
          .split(',')
          .map((key) => key.trim())
          .filter(Boolean)
      ),
    ])
    .pipe(z.array(z.string().regex(PARAM_KEY)).max(max));

export const messagesQuerySchema = z.object({
  from: isoDateTime('from').describe('Start of the window, ISO 8601 UTC date-time.'),
  to: isoDateTime('to').describe(
    'End of the window, ISO 8601 UTC date-time. The window may span at most 7 days.'
  ),
  cursor: z
    .string()
    .optional()
    .describe('Opaque `page.nextCursor` of the previous response; omit for the first page.'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(200)
    .describe('Messages per page, 1-1000. Default 200.'),
  params: keyList(20)
    .optional()
    .describe(
      'Comma-separated raw parameter names (e.g. `can.engine.rpm,din1`), at most 20, returned as extra columns of each row.'
    ),
  where: z
    .string()
    .transform((value, ctx) => {
      const parsed = parseMessageFilters(value);
      if (parsed.ok) return parsed.filters;
      ctx.addIssue({ code: 'custom', message: parsed.error });
      return z.NEVER;
    })
    .optional()
    .describe(
      `Only messages matching every condition: comma-separated \`<key>:<gt|gte|lt|lte|eq>:<number>\`, at most ${MAX_MESSAGE_FILTERS}, e.g. \`speed:gt:80,can.engine.rpm:gte:1500\`. A key is a telemetry channel or a raw parameter name; a message without the key does not match. Paging applies to the filtered log.`
    ),
});

export const seriesQuerySchema = z.object({
  keys: keyList(8)
    .pipe(z.array(z.string()).min(1))
    .describe(
      'Comma-separated, 1-8: telemetry channels (`speed`, `fuelLevel`, `externalVoltage`, …) or raw parameter names (`can.engine.rpm`).'
    ),
  from: isoDateTime('from').describe('Start of the window, ISO 8601 UTC date-time.'),
  to: isoDateTime('to').describe(
    'End of the window, ISO 8601 UTC date-time. The window may span at most 31 days.'
  ),
  bucket: z.coerce
    .number()
    .int()
    .min(10)
    .max(86_400)
    .optional()
    .describe(
      'Bucket width in seconds, 10-86400. Omit to have one chosen that keeps the window to about 500 points.'
    ),
});
