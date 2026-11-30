import { z } from 'zod';

/** The queries `/v1/analytics/driving/*` parse. Re-exported by `schemas.ts`. */

const csv = z
  .string()
  .optional()
  .transform((v) =>
    v
      ? v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined
  );

export const drivingQuerySchema = z.object({
  from: z
    .string()
    .describe(
      'Start of the period. YYYY-MM-DD means that calendar day in the user time zone; a full ISO 8601 datetime is an exact instant. Periods over 366 days are rejected.'
    ),
  to: z
    .string()
    .describe(
      'End of the period, inclusive, same formats as `from`. YYYY-MM-DD includes the whole day.'
    ),
  vehicleId: z
    .string()
    .optional()
    .describe('Only this vehicle (ID). Ignored when `vehicleIds` is set.'),
  vehicleIds: csv.describe('Only these vehicles: comma-separated vehicle IDs.'),
  /** `unassigned` stands for rows with no driver — the summary's unassigned row. */
  driverIds: csv.describe(
    'Comma-separated driver ids; `unassigned` matches violations and trips with no driver'
  ),
  /** Scoring criterion slugs; ones that are not a scoring criterion are ignored. */
  criteria: csv.describe(
    'Comma-separated scoring criterion slugs; slugs that are not a criterion are ignored'
  ),
  tiers: csv
    .transform((v) => v?.map(Number).filter((n) => Number.isInteger(n)))
    .describe(
      'Only violations of these tiers: comma-separated tier numbers, as in the `tier` field of a violation.'
    ),
});

export const summaryQuerySchema = drivingQuerySchema.extend({
  by: z
    .enum(['driver', 'vehicle', 'fleet'])
    .default('driver')
    .describe(
      'What each summary row stands for: driver, vehicle or one fleet row. Default driver.'
    ),
});

export const violationsQuerySchema = drivingQuerySchema.extend({
  severity: csv
    .transform((v) =>
      v
        ?.map((s) => s.toUpperCase())
        .filter((s) => ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(s))
    )
    .describe('Only these severities: comma-separated LOW, MEDIUM, HIGH, CRITICAL.'),
  /** Keep violations whose scored value reaches this. */
  minValue: z.coerce
    .number()
    .min(0)
    .optional()
    .describe('Only violations whose measured value (in the criterion unit) is at least this.'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(500)
    .default(50)
    .describe('Violations per page, 1-500. Default 50.'),
  cursor: z
    .string()
    .optional()
    .describe('Opaque `page.nextCursor` of the previous response; omit for the first page.'),
});

export type DrivingQuery = z.infer<typeof drivingQuerySchema>;
