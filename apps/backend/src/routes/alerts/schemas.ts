import { z } from 'zod';

const alertStatusSchema = z.enum(['NEW', 'ACKNOWLEDGED', 'RESOLVED']);
const severitySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

/** `a,b,c` in a query string, as a list; one value is a list of one. */
const splitCsv = (value: unknown) =>
  typeof value === 'string' ? value.split(',').filter(Boolean) : value;

export const alertListQuery = z.object({
  status: alertStatusSchema
    .optional()
    .describe('Exact alert status: NEW, ACKNOWLEDGED or RESOLVED. Takes precedence over state.'),
  /**
   * Open is new and acknowledged together: acknowledging says somebody has
   * it, not that it is over, so it stays on the list everybody works from.
   */
  state: z
    .enum(['open', 'resolved'])
    .optional()
    .describe(
      'open = NEW and ACKNOWLEDGED together, resolved = RESOLVED. Ignored when status is set.'
    ),
  vehicleId: z
    .preprocess(splitCsv, z.array(z.string().uuid()).max(200).optional())
    .describe('Comma-separated vehicle IDs (at most 200). Only alerts for these vehicles.'),
  severity: z
    .preprocess(splitCsv, z.array(severitySchema).optional())
    .describe('Comma-separated severities: LOW, MEDIUM, HIGH, CRITICAL.'),
  type: z
    .preprocess(splitCsv, z.array(z.string().min(1).max(80)).max(50).optional())
    .describe(
      'Comma-separated alert type codes (at most 50), for example the event type that raised them.'
    ),
  /** Matched against the title, the message, the vehicle name and its plate. */
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .describe(
      'Case-insensitive text search over title, message, vehicle name and plate number, up to 100 characters.'
    ),
  from: z.coerce.date().optional().describe('Only alerts at or after this time, ISO 8601 UTC.'),
  to: z.coerce.date().optional().describe('Only alerts at or before this time, ISO 8601 UTC.'),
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

/**
 * Only forward moves. An alert goes new → acknowledged → resolved; letting the
 * API set it back to new would let two dispatchers undo each other's work with
 * no record that either happened.
 */
export const alertUpdateBody = z.object({
  status: z
    .enum(['ACKNOWLEDGED', 'RESOLVED'])
    .describe('New status. Only forward moves are allowed: ACKNOWLEDGED or RESOLVED.'),
});

export const alertIdParam = z.object({ id: z.string().uuid().describe('Alert ID.') });

/** JSON schema for the list query: documents the parameters; zod does the parsing. */
export const alertListQuerystring = {
  type: 'object',
  properties: {
    status: {
      type: 'string',
      enum: ['NEW', 'ACKNOWLEDGED', 'RESOLVED'],
      description: 'Exact alert status: NEW, ACKNOWLEDGED or RESOLVED.',
    },
    state: {
      type: 'string',
      enum: ['open', 'resolved'],
      description: 'open (NEW and ACKNOWLEDGED) or resolved. Ignored when status is set.',
    },
    // Comma-separated lists; zod checks each value.
    vehicleId: { type: 'string', description: 'Comma-separated vehicle IDs.' },
    severity: {
      type: 'string',
      description: 'Comma-separated severities: LOW, MEDIUM, HIGH, CRITICAL.',
    },
    type: { type: 'string', description: 'Comma-separated alert type codes.' },
    q: {
      type: 'string',
      description: 'Text search over title, message, vehicle name and plate number.',
    },
    from: {
      type: 'string',
      description: 'Only alerts at or after this time, ISO 8601 UTC.',
    },
    to: {
      type: 'string',
      description: 'Only alerts at or before this time, ISO 8601 UTC.',
    },
    cursor: {
      type: 'string',
      description: 'Opaque nextCursor from the preceding page. Omit for the first.',
    },
    limit: {
      type: 'number',
      default: 50,
      description: 'Page size, 1-200. Defaults to 50.',
    },
  },
} as const;
