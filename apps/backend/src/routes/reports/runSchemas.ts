import {
  CreateReportRunRequestSchema,
  ReportRunListResponseSchema,
  ReportRunSchema,
  ReportRunStatusSchema,
  ReportRunTriggerSchema,
} from '@routly/shared';
import { z } from 'zod';
import { responseSchemas } from '../../lib/openapi/response.js';

export const runRequestSchema = CreateReportRunRequestSchema;
export const runIdParam = z.object({
  runId: z.string().min(1).describe('Report run ID returned by createReportRun or listReportRuns.'),
});
export const runListQuery = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe('Runs per page, from 1 to 100.'),
  cursor: z.string().optional().describe('Opaque nextCursor from the preceding page.'),
  status: ReportRunStatusSchema.optional().describe('Only runs with this execution status.'),
  trigger: ReportRunTriggerSchema.optional().describe('Only runs started by this trigger.'),
});
export const runExportQuery = z.object({
  format: z
    .enum(['csv', 'xlsx', 'pdf'])
    .default('xlsx')
    .describe('Download format for the stored result.'),
  columns: z
    .string()
    .min(1)
    .optional()
    .describe(
      'Comma-separated column keys in viewer order. Omit to use the saved columns. An OBJECTS run grouped by VEHICLE also accepts stat.<sensor type>.<statistic> keys.'
    ),
});
export const runDetailResponses = responseSchemas({ 200: ReportRunSchema });
export const runCreateResponses = responseSchemas({ 202: ReportRunSchema });
export const runListResponses = responseSchemas({ 200: ReportRunListResponseSchema });
