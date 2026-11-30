import { z } from 'zod';
import { queryBoolean } from '../../schemas/common.js';
import { JOURNAL_SORTS } from './records.sort.js';

/**
 * The journal's read shapes: which records a list or an export covers, and
 * the export's own options. What a write sends is in `schemas.records.ts`.
 */

/**
 * A journal date bound: a UTC day (`YYYY-MM-DD`) or a full ISO date-time.
 *
 * Strict on purpose. `new Date('2026-13-45')` is Invalid Date, which Prisma
 * turns into a 500, and `new Date('2026-02-30')` quietly becomes 2 March, which
 * is a filter nobody asked for. Null for anything that is not a real instant.
 */
export function parseDateBound(raw: string, end: boolean): Date | null {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (day) {
    const [year, month, date] = day.slice(1).map(Number);
    const start = new Date(Date.UTC(year, month - 1, date));
    const real =
      start.getUTCFullYear() === year &&
      start.getUTCMonth() === month - 1 &&
      start.getUTCDate() === date;
    if (!real) return null;
    return end ? new Date(start.getTime() + 86_400_000 - 1) : start;
  }
  if (!/^\d{4}-\d{2}-\d{2}T/.test(raw)) return null;
  const instant = new Date(raw);
  return Number.isNaN(instant.getTime()) ? null : instant;
}

const dateBound = z
  .string()
  .refine((raw) => parseDateBound(raw, false) !== null, 'Expected YYYY-MM-DD or an ISO date-time');

/** The journal export's ceilings (see export.ts): a PDF lays out every row. */
export const EXPORT_MAX_ROWS = 10_000;
export const EXPORT_MAX_ROWS_PDF = 2_000;

/** The journal filters, shared by the list and the export. */
const journalFilters = {
  vehicleId: z.string().uuid().optional().describe('Only records of this vehicle.'),
  planId: z.string().uuid().optional().describe('Only records linked to this plan.'),
  vendor: z
    .string()
    .max(200)
    .optional()
    .describe('Only records whose vendor contains this text, case-insensitive.'),
  from: dateBound
    .optional()
    .describe('Only work done on or after this UTC day (YYYY-MM-DD) or ISO 8601 date-time.'),
  to: dateBound
    .optional()
    .describe(
      'Only work done on or before this UTC day (YYYY-MM-DD, the whole day) or ISO 8601 date-time.'
    ),
};

/** The order the list and the export share, so the file matches the table. */
const journalOrder = {
  sort: z
    .enum(JOURNAL_SORTS)
    .default('performedAt')
    .describe('Row order. Default newest work first (`performedAt` descending).'),
  dir: z.enum(['asc', 'desc']).default('desc').describe('Sort direction. Default descending.'),
};

export const recordQuery = z.object({
  ...journalFilters,
  ...journalOrder,
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(200)
    .default(50)
    .describe('Page size, 1-200. Defaults to 50.'),
  cursor: z
    .string()
    .optional()
    .describe('Opaque nextCursor from the preceding page. Omit for the first.'),
});

export const exportQuery = z.object({
  ...journalFilters,
  ...journalOrder,
  /** At most EXPORT_MAX_ROWS rows (EXPORT_MAX_ROWS_PDF as PDF); more is a 400. */
  format: z
    .enum(['csv', 'xlsx', 'pdf'])
    .default('xlsx')
    .describe('File format: csv, xlsx or pdf. Defaults to xlsx.'),
  attachments: queryBoolean(
    "PDF only: append the records' PDF attachments after the journal table. Requires MANAGER role or above."
  ),
});
