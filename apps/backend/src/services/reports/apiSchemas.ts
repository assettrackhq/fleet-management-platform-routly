import { MAX_DATE_RANGE_DAYS } from '@routly/shared';
import { z } from 'zod';

// Enums matching Prisma schema
export const reportTypeSchema = z.enum([
  'OBJECTS',
  'EVENTS',
  'DRIVING_SCORE',
  'VIOLATIONS',
  'MAINTENANCE',
]);
const rowGroupBySchema = z.enum(['VEHICLE', 'VEHICLE_GROUP', 'DRIVER', 'DATE']);
const violationSeveritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

// Constants
// One number, agreed with the server — see @routly/shared/limits.

// Date range validation helper
function validateDateRange(from: string, to: string): boolean {
  const fromDate = new Date(from);
  const toDate = new Date(to);
  const diffMs = toDate.getTime() - fromDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays <= MAX_DATE_RANGE_DAYS && diffDays >= 0;
}

/**
 * Fields shared by report generation and export: what to report on, over which
 * period, for which vehicles.
 */
const reportConfigShape = {
  reportType: reportTypeSchema.describe(
    'Report type: OBJECTS (per-vehicle telemetry totals), EVENTS (event list), DRIVING_SCORE (driver scores), VIOLATIONS (scored violations) or MAINTENANCE (service plans and spend).'
  ),
  rowGroupBy: rowGroupBySchema.describe(
    'How rows are grouped: VEHICLE, VEHICLE_GROUP, DRIVER or DATE.'
  ),
  eventTypes: z
    .array(z.string())
    .default([])
    .describe('Event type codes to include (EVENTS reports). Empty means all types.'),
  columns: z
    .array(z.string())
    .default([])
    .describe(
      'Column keys to include, in order. Empty means the default column set. OBJECTS reports grouped by VEHICLE also accept sensor statistics as stat.<sensor type>.<statistic>, e.g. stat.fuel_level.initial or stat.temperature.max.'
    ),
  from: z.string().datetime().describe('Period start, ISO 8601 UTC datetime.'),
  to: z
    .string()
    .datetime()
    .describe(
      `Period end, ISO 8601 UTC datetime. Must not be before from; the range is at most ${MAX_DATE_RANGE_DAYS} days.`
    ),
  vehicleIds: z
    .array(z.string())
    .optional()
    .describe('Restrict to these vehicle IDs. Omit for all vehicles the caller can access.'),
  groupIds: z
    .array(z.string())
    .optional()
    .describe('Restrict to vehicles in these group IDs. Omit for no group filter.'),
  driverIds: z.array(z.string()).optional().describe('Restrict to these driver IDs.'),
  /**
   * MAINTENANCE only: who logged the work. Named apart from driverIds on
   * purpose — driverIds filters by the vehicle's Driver, this by the User.
   */
  performerIds: z
    .array(z.string())
    .optional()
    .describe('MAINTENANCE reports only: keep work logged by these user IDs.'),
  /**
   * Restrict to events that happened inside — or outside — these geofences.
   * EVENTS reports only: an objects report aggregates telemetry over a whole
   * period, and "the part of a day spent in a zone" is a different figure
   * from "the events that happened there".
   */
  geofenceIds: z
    .array(z.string())
    .optional()
    .describe(
      'EVENTS reports only: keep events that happened inside or outside these geofence IDs.'
    ),
  geofenceMode: z
    .enum(['inside', 'outside'])
    .default('inside')
    .describe('With geofenceIds: keep events inside (default) or outside the geofences.'),
  /**
   * VIOLATIONS only: the violations tab's own filters, so the file lists what
   * the feed shows — these severities, and violations whose scored value
   * reaches `minValue`.
   */
  severities: z
    .array(violationSeveritySchema)
    .optional()
    .describe(
      'VIOLATIONS reports only: keep violations of these severities (LOW, MEDIUM, HIGH, CRITICAL).'
    ),
  minValue: z
    .number()
    .min(0)
    .optional()
    .describe('VIOLATIONS reports only: keep violations whose scored value is at least this.'),
};

const dateRangeRule = {
  message: `Date range must not exceed ${MAX_DATE_RANGE_DAYS} days`,
  path: ['to'],
};

// Report generation schemas
export const generateReportSchema = z
  .object(reportConfigShape)
  .refine((data) => validateDateRange(data.from, data.to), dateRangeRule);

const formatSchema = z.enum(['csv', 'xlsx', 'pdf']);

/**
 * What a saved report replays on each run: the generate body without the
 * period, which each run supplies, plus the attachment format. Checked on save
 * so a schedule cannot store what the generate route would have refused.
 */
export const reportTemplateConfigSchema = z
  .object(reportConfigShape)
  .passthrough()
  .omit({ from: true, to: true })
  .extend({
    format: formatSchema
      .optional()
      .describe('Attachment format for scheduled delivery: csv (default), xlsx or pdf.'),
  });

// Export schemas
export const exportReportSchema = z
  .object({
    ...reportConfigShape,
    format: formatSchema.default('xlsx').describe('File format: csv, xlsx (default) or pdf.'),
  })
  .refine((data) => validateDateRange(data.from, data.to), dateRangeRule);
