import { z } from 'zod';
import { EventTypeSchema } from './events.js';

// ============================================
// Report Types
// ============================================

const ReportTypes = ['OBJECTS', 'EVENTS', 'DRIVING_SCORE', 'VIOLATIONS', 'MAINTENANCE'] as const;
const ReportTypeSchema = z.enum(ReportTypes);
export type ReportType = z.infer<typeof ReportTypeSchema>;

const RowGroupByOptions = ['VEHICLE', 'VEHICLE_GROUP', 'DRIVER', 'DATE'] as const;
const RowGroupBySchema = z.enum(RowGroupByOptions);
export type RowGroupBy = z.infer<typeof RowGroupBySchema>;

const ExportFormats = ['csv', 'xlsx', 'pdf'] as const;
const ExportFormatSchema = z.enum(ExportFormats);
export type ExportFormat = z.infer<typeof ExportFormatSchema>;

// ============================================
// Report Request Schemas
// ============================================

const GenerateReportRequestSchema = z.object({
  reportType: ReportTypeSchema,
  rowGroupBy: RowGroupBySchema,
  eventTypes: z.array(EventTypeSchema).optional(),
  columns: z.array(z.string()).optional(),
  from: z.string().datetime(),
  to: z.string().datetime(),
  vehicleIds: z.array(z.string().uuid()).optional(),
  groupIds: z.array(z.string().uuid()).optional(),
  driverIds: z.array(z.string().uuid()).optional(),
  /**
   * Narrows an EVENTS report to what happened inside — or outside — these
   * geofences. Ignored by OBJECTS reports, which aggregate a whole period:
   * "time spent in a zone" is a different figure from "events that happened
   * there", and answering the first needs a different query, not a filter.
   */
  geofenceIds: z.array(z.string().uuid()).optional(),
  geofenceMode: z.enum(['inside', 'outside']).optional(),
  /** VIOLATIONS only: the violations tab's severity and minimum-value filters. */
  severities: z.array(z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])).optional(),
  minValue: z.number().min(0).optional(),
  /** MAINTENANCE only: createdById user ids. Not driverIds — see backend. */
  performerIds: z.array(z.string().uuid()).optional(),
});

export type GenerateReportRequest = z.infer<typeof GenerateReportRequestSchema>;

const ExportReportRequestSchema = GenerateReportRequestSchema.extend({
  // The backend defaults to xlsx; the schema says so too, so omitting the
  // format is valid on both sides of the wire.
  format: ExportFormatSchema.default('xlsx'),
});

export type ExportReportRequest = z.infer<typeof ExportReportRequestSchema>;

// ============================================
// Report Response Schemas
// ============================================

const ReportRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
  })
  .catchall(z.unknown());

export type ReportRow = z.infer<typeof ReportRowSchema>;

export const ReportResponseSchema = z.object({
  reportType: ReportTypeSchema,
  rowGroupBy: RowGroupBySchema,
  from: z.string().datetime(),
  to: z.string().datetime(),
  generatedAt: z.string().datetime(),
  rows: z.array(ReportRowSchema),
  totals: z.record(z.string(), z.number().nullable()).optional(),
  // Events report specific fields
  totalCount: z.number().optional(),
  warning: z.string().optional(),
  limited: z.boolean().optional(),
  filteredCount: z.number().optional(),
});

// ============================================
// Report Template Schema
// ============================================

export const ReportTemplateSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(120),
  description: z.string().nullable().optional(),
  reportType: ReportTypeSchema,
  rowGroupBy: RowGroupBySchema,
  eventTypes: z.array(EventTypeSchema).default([]),
  columns: z.array(z.string()).default([]),
  defaultPeriod: z.string().nullable().optional(),
  isDefault: z.boolean().default(false),
  config: z.record(z.string(), z.unknown()),
  schedule: z.string().nullable(),
  scheduleLabel: z.string().nullable(),
  recipients: z.array(z.string()),
  lastRunAt: z.string().datetime().nullable(),
  lastStatus: z.string().nullable(),
  lastError: z.string().nullable(),
  canEdit: z.boolean(),
  canChangeDelivery: z.boolean(),
  owner: z.object({ name: z.string().nullable(), email: z.string() }).nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ReportTemplate = z.infer<typeof ReportTemplateSchema>;
