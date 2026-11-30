import { z } from 'zod';
import { queryBoolean } from '../../schemas/common.js';
import { METRIC_OPERATORS, type MetricCondition } from '../../services/activities/filter.js';

type Operator = (typeof METRIC_OPERATORS)[number];

/** A counter name, as a calculator's `as` field is allowed to spell one. */
const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

function isOperator(value: string | undefined): value is Operator {
  return METRIC_OPERATORS.includes(value as Operator);
}

export const listQuery = z.object({
  vehicleId: z.string().uuid().optional(),
  /** Covers the subtree, as every group filter in this product does. */
  groupId: z.string().uuid().optional(),
  driverId: z.string().uuid().optional(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  /** Comma-separated slugs. Absent means every type. */
  types: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    )
    .optional(),
  /**
   * True for intervals still open, false for closed ones. Absent means both —
   * which is what a timeline wants, since an open interval is the one thing on
   * it that is still happening.
   */
  active: queryBoolean('true: only intervals still open; false: only closed ones. Default both.'),
  /**
   * Only intervals that name this geofence.
   *
   * note: matched on the metrics payload, so it finds the interval types that
   * record a geofence — a visit, a dwell — and not, say, a trip that happened
   * to pass through one. Answering that needs the route on the interval, which
   * is the `route` counter in #47.
   */
  geofenceId: z.string().uuid().optional(),
  /**
   * Comparisons against the counter payload: `distance:gte:50,duration:lt:600`.
   *
   * Free-form on purpose. A counter's name is whatever its `as` says, so a
   * fleet that adds a `pto` or a `doorOpenS` counter can filter on it the same
   * afternoon — which fixed parameters like `minDistance` could never do.
   */
  metric: z
    .string()
    .transform((value, ctx) => {
      const conditions: MetricCondition[] = [];

      for (const raw of value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)) {
        const [name, op, amount] = raw.split(':');
        const parsed = Number(amount);

        if (!name || !NAME.test(name) || !isOperator(op) || !Number.isFinite(parsed)) {
          ctx.addIssue({
            code: 'custom',
            message: `Expected <counter>:<${METRIC_OPERATORS.join('|')}>:<number>, got "${raw}"`,
          });
          return z.NEVER;
        }

        conditions.push({ name, op, value: parsed });
      }

      return conditions;
    })
    .optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});
