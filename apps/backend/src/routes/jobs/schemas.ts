import { z } from 'zod';
import { JOB_KIND_WIRE } from '../../services/jobs/values.js';
import { exportReportSchema, generateReportSchema } from '../../services/reports/apiSchemas.js';

/**
 * Request schemas for `/v1/jobs`.
 *
 * A job's `input` is exactly the body of the synchronous endpoint it stands in
 * for, parsed by the very same schema — so an agent that can call
 * `generateReport` can queue it unchanged, and the two cannot drift.
 */

export const createJobSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z
      .literal(JOB_KIND_WIRE.report_generate)
      .describe('Run a report and keep its rows as JSON (the generateReport operation).'),
    input: generateReportSchema.describe(
      'Exactly the request body of POST /v1/reports/generate (generateReport).'
    ),
  }),
  z.object({
    kind: z
      .literal(JOB_KIND_WIRE.report_export)
      .describe(
        'Run a report and keep it as a csv, xlsx or pdf file (the exportReport operation).'
      ),
    input: exportReportSchema.describe(
      'Exactly the request body of POST /v1/reports/export (exportReport), including `format`.'
    ),
  }),
]);

export const jobIdParam = z.object({
  id: z.string().min(1).describe('Job ID, as returned by createJob or listJobs.'),
});

export const jobStatusSchema = z.enum(['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED']);

export const listJobsQuery = z.object({
  page: z.coerce.number().int().positive().default(1).describe('Page number, starting at 1.'),
  limit: z.coerce.number().int().min(1).max(100).default(20).describe('Jobs per page, 1 to 100.'),
  status: jobStatusSchema
    .optional()
    .describe('Only jobs in this state, e.g. QUEUED or RUNNING to find work still pending.'),
  kind: z.enum(JOB_KIND_WIRE).optional().describe('Only jobs of this kind.'),
});
