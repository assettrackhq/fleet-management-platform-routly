import { z } from 'zod';

/**
 * The journal's write shapes: logging work, correcting it, deleting it.
 * Filtering and exporting are in `schemas.journal.ts`; plans and the path
 * parameters in `schemas.ts`.
 */

const money = z.number().min(0).max(10_000_000);

const odometerKm = z.number().min(0).max(10_000_000);
const engineHours = z.number().min(0).max(1_000_000);
const CURRENCY =
  "ISO 4217 currency code of cost, 3 letters (for example SEK). Defaults to the organization's currency.";

export const completeBody = z.object({
  performedAt: z.coerce
    .date()
    .default(() => new Date())
    .describe('When the work was done, ISO 8601 UTC. Defaults to now.'),
  /** Omitted takes the vehicle's own reading, which is the usual case. */
  odometerKm: odometerKm
    .nullish()
    .describe(
      "Odometer in kilometres at the time of service. Omitted uses the vehicle's current reading."
    ),
  engineHours: engineHours
    .nullish()
    .describe("Engine hours at the time of service. Omitted uses the vehicle's current reading."),
  cost: money.nullish().describe('Total cost in the given currency, 0-10000000. Null if unknown.'),
  currency: z.string().length(3).optional().describe(CURRENCY),
  vendor: z.string().max(200).nullish().describe('Garage or supplier name, up to 200 characters.'),
  notes: z.string().max(2000).nullish().describe('Free-text notes, up to 2000 characters.'),
});

/** One position on a record: a part or an hour of labour. */
const recordItem = z.object({
  kind: z.enum(['PART', 'LABOUR']).describe('PART for a part, LABOUR for work time.'),
  description: z.string().min(1).max(500).describe('What the position is, 1-500 characters.'),
  partNumber: z
    .string()
    .max(100)
    .nullish()
    .describe('Manufacturer or supplier part number, up to 100 characters.'),
  /** Pieces for PART, hours for LABOUR. */
  quantity: z
    .number()
    .positive()
    .max(999_999)
    .describe('Pieces for a PART, hours for LABOUR; above 0, at most 999999.'),
  /** Price per piece, or rate per hour. */
  unitPrice: money.describe('Price per piece, or rate per hour, in the record currency.'),
});

const ITEMS =
  'Parts and labour, at most 50. When given, the record cost is their total; a `cost` sent with them must match it (400 otherwise).';

/** Work done to a vehicle; with a planId it is that plan's service. */
export const recordBody = completeBody.extend({
  vehicleId: z.string().uuid().describe('Vehicle the work was done on.'),
  name: z
    .string()
    .min(1)
    .max(120)
    .describe('What was done, for example "Tyre replacement", 1-120 characters.'),
  planId: z
    .string()
    .uuid()
    .nullish()
    .describe(
      "Plan of the same vehicle this work services; the plan's interval then restarts from this record. Requires MANAGER role or above."
    ),
  location: z
    .string()
    .max(300)
    .nullish()
    .describe('Where the work was done, up to 300 characters.'),
  items: z.array(recordItem).max(50).default([]).describe(ITEMS),
});

export const recordPatchBody = z.object({
  name: z.string().min(1).max(120).optional().describe('What was done, 1-120 characters.'),
  performedAt: z.coerce.date().optional().describe('When the work was done, ISO 8601 UTC.'),
  odometerKm: odometerKm
    .nullable()
    .optional()
    .describe('Odometer in kilometres at the time of service. Null clears it.'),
  engineHours: engineHours
    .nullable()
    .optional()
    .describe('Engine hours at the time of service. Null clears it.'),
  cost: money
    .nullable()
    .optional()
    .describe(
      'Total cost, 0-10000000. Null clears it. Refused with 400 on a record that has items unless they are replaced too.'
    ),
  currency: z.string().length(3).optional().describe('ISO 4217 currency code of cost, 3 letters.'),
  vendor: z.string().max(200).nullable().optional().describe('Garage or supplier name.'),
  notes: z.string().max(2000).nullable().optional().describe('Free-text notes.'),
  location: z.string().max(300).nullable().optional().describe('Where the work was done.'),
  status: z
    .literal('COMPLETED')
    .optional()
    .describe('COMPLETED closes a record a device detected; it cannot be reopened.'),
  /** Relinking recomputes the origin of both the old and the new plan. */
  planId: z
    .string()
    .uuid()
    .nullable()
    .optional()
    .describe(
      'Link the record to another plan of the same vehicle, or null to unlink it. Moves the plans involved; requires MANAGER role or above.'
    ),
  /** Full replacement when present. */
  items: z
    .array(recordItem)
    .max(50)
    .optional()
    .describe(
      'Replaces all parts and labour, at most 50; the cost becomes their total. [] removes them and keeps the cost.'
    ),
});

export const bulkDeleteBody = z.object({
  ids: z
    .array(z.string().uuid())
    .min(1)
    .max(200)
    .describe('Maintenance record IDs to delete, 1-200. All are deleted or none.'),
});

export const bulkDeleteResponse = {
  200: {
    description: 'Records deleted',
    type: 'object',
    properties: {
      deleted: { type: 'number', description: 'Number of records deleted.' },
    },
  },
};
