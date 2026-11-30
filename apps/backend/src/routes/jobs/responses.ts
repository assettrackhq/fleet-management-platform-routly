import { ReportResponseSchema } from '@routly/shared';
import { z } from 'zod';
import { problemResponse, routeProblemResponse } from '../../lib/openapi/problem.js';
import { isoDateTime, paginatedResponse, responseSchemas } from '../../lib/openapi/response.js';
import { MAX_ACTIVE_JOBS_PER_ORG } from '../../services/jobs/index.js';
import { JOB_KIND_WIRE } from '../../services/jobs/values.js';
import { jobStatusSchema } from './schemas.js';

/**
 * Response schemas for `/v1/jobs`, from `toApiJob` in `services/jobs`.
 */

const problemSchema = z
  .looseObject({
    type: z.string(),
    title: z.string(),
    status: z.number(),
    detail: z.string().optional(),
    errorCode: z.string().optional(),
  })
  .describe('RFC 7807 problem describing why the job failed.');

const jobSchema = z.looseObject({
  id: z.string().describe('Job ID.'),
  kind: z
    .enum(JOB_KIND_WIRE)
    .describe('report.generate, report.export, or report.run (created through template runs).'),
  status: jobStatusSchema.describe(
    'QUEUED → RUNNING → SUCCEEDED or FAILED. Poll getJob until it is one of the last two.'
  ),
  input: z.unknown().describe('The input the job was created with, after defaults were applied.'),
  createdAt: isoDateTime(),
  startedAt: isoDateTime().nullable().describe('When a worker picked the job up.'),
  finishedAt: isoDateTime().nullable().describe('When the job succeeded or failed.'),
  expiresAt: isoDateTime().describe(
    'When the job and its result are deleted: 24 hours after it finished.'
  ),
  error: problemSchema.nullable(),
  resultUrl: z
    .string()
    .nullable()
    .describe('Path of getJobResult once the job has SUCCEEDED; null before.'),
  fileName: z.string().nullable().describe('report.export only: the file name of the result.'),
  contentType: z.string().nullable().describe('report.export only: the media type of the file.'),
});

const jobDetailSchema = jobSchema.extend({
  result: z
    .union([ReportResponseSchema, z.object({ runId: z.string() })])
    .nullable()
    .optional()
    .describe(
      'Once SUCCEEDED: report.generate contains the report; report.run contains its permanent runId.'
    ),
});

export const createJobResponses = responseSchemas({ 202: jobSchema });

/** The Idempotency-Key answers and the job ceiling, beside what every write documents. */
export const createJobDocs = {
  ...createJobResponses.response,
  422: problemResponse('422'),
  429: routeProblemResponse(
    '429',
    `Too many requests: the rate limit, or errorCode TOO_MANY_ACTIVE_JOBS when your organization already has ${MAX_ACTIVE_JOBS_PER_ORG} jobs QUEUED or RUNNING. Wait \`Retry-After\` seconds.`
  ),
};
export const getJobResponses = responseSchemas({ 200: jobDetailSchema });
export const listJobsResponses = responseSchemas({ 200: paginatedResponse(jobSchema) });

/** Docs only: a file or JSON, so nothing to check at runtime. */
export const jobResultDocs = {
  200: {
    description:
      'report.export: the file (csv, xlsx or pdf) with Content-Disposition. report.generate: the report as JSON. report.run: a permanent runId reference.',
    content: {
      'application/json': {
        schema: z.toJSONSchema(z.union([ReportResponseSchema, z.object({ runId: z.string() })]), {
          target: 'openapi-3.0',
          io: 'output',
        }),
      },
      'text/csv': { schema: { type: 'string' } },
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
        schema: { type: 'string', format: 'binary' },
      },
    },
  },
  409: problemResponse('409'),
};
