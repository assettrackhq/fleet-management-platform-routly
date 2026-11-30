import { z } from 'zod';
import { ReportResponseSchema } from './reports.js';

export const ReportRunStatusSchema = z.enum(['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED']);
export const ReportRunTriggerSchema = z.enum(['MANUAL', 'SCHEDULE', 'API']);
export type ReportRunStatus = z.infer<typeof ReportRunStatusSchema>;
export type ReportRunTrigger = z.infer<typeof ReportRunTriggerSchema>;

export const CreateReportRunRequestSchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  vehicleIds: z.array(z.string()).optional(),
  groupIds: z.array(z.string()).optional(),
  driverIds: z.array(z.string()).optional(),
});
export interface CreateReportRunRequest extends z.infer<typeof CreateReportRunRequestSchema> {}

export const ReportRunDeliverySchema = z.object({
  id: z.string(),
  runId: z.string(),
  recipient: z.string(),
  status: z.enum(['SENT', 'FAILED']),
  error: z.string().nullable(),
  sentAt: z.string().datetime().nullable(),
});
export interface ReportRunDelivery extends z.infer<typeof ReportRunDeliverySchema> {}

export const ReportRunSchema = z.object({
  id: z.string(),
  organizationId: z.string(),
  templateId: z.string().nullable(),
  templateName: z.string(),
  trigger: ReportRunTriggerSchema,
  requestedById: z.string().nullable(),
  requestedBy: z.object({ name: z.string().nullable(), email: z.string() }).nullable(),
  parameters: z.record(z.string(), z.unknown()),
  status: ReportRunStatusSchema,
  startedAt: z.string().datetime().nullable(),
  finishedAt: z.string().datetime().nullable(),
  rowCount: z.number().int().nullable(),
  error: z.string().nullable(),
  result: ReportResponseSchema.nullable(),
  resultExpiresAt: z.string().datetime().nullable(),
  resultExpired: z.boolean(),
  resultRestricted: z
    .boolean()
    .describe('The caller may read the run metadata but not its stored result.'),
  createdAt: z.string().datetime(),
  deliveries: z.array(ReportRunDeliverySchema),
});
export interface ReportRun extends z.infer<typeof ReportRunSchema> {}
export const ReportRunListResponseSchema = z.object({
  data: z.array(ReportRunSchema),
  nextCursor: z.string().nullable(),
});
export interface ReportRunListQuery {
  limit?: number;
  cursor?: string;
  status?: ReportRunStatus;
  trigger?: ReportRunTrigger;
}
export interface ReportRunExportQuery {
  format: 'csv' | 'xlsx' | 'pdf';
  columns?: string;
}
