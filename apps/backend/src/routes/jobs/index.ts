import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { MAX_ACTIVE_JOBS_PER_ORG } from '../../services/jobs/index.js';
import { createJob, getJob, getJobResult, listJobs } from './handlers.js';
import {
  createJobDocs,
  createJobResponses,
  getJobResponses,
  jobResultDocs,
  listJobsResponses,
} from './responses.js';
import { createJobSchema, jobIdParam, listJobsQuery } from './schemas.js';

/**
 * Asynchronous jobs: work that outlives a request.
 *
 * A year of events for a large fleet does not fit in a gateway timeout, and an
 * agent whose call timed out cannot tell whether to retry. Here the request
 * only queues the work (202 + `Location`); the caller polls the job and reads
 * the result when it is ready. Every job is private to the person who created
 * it — another user of the same organisation gets 404, not 403, so the IDs of
 * other people's work cannot be probed.
 */
export default async function jobRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.post(
    '/v1/jobs',
    {
      schema: {
        ...requestSchemas({ body: createJobSchema }),
        operationId: 'createJob',
        summary: 'Queue a report or export as a background job',
        description: `Queues work that may take longer than one request: \`report.generate\` (rows as JSON) or \`report.export\` (a csv/xlsx/pdf file). \`input\` is exactly the body generateReport or exportReport takes and is validated, access-checked (403 for vehicles or groups outside your scope) and audited now, as you. Returns 202 with the job and a Location header; poll getJob until status is SUCCEEDED or FAILED, then call getJobResult. Prefer this over the synchronous endpoints for long periods or large fleets. Send an Idempotency-Key header to make retries safe. An organization may have at most ${MAX_ACTIVE_JOBS_PER_ORG} jobs QUEUED or RUNNING at once; the next is refused with 429 (errorCode TOO_MANY_ACTIVE_JOBS) and a Retry-After. Results are kept for 24 hours.`,
        tags: ['jobs'],
        response: createJobDocs,
      },
      config: { responseSchemas: createJobResponses.check },
    },
    createJob(fastify)
  );

  fastify.get(
    '/v1/jobs',
    {
      schema: {
        ...requestSchemas({ query: listJobsQuery }),
        operationId: 'listJobs',
        summary: 'List your recent jobs',
        description:
          'Lists the jobs you created in this organization, newest first, paginated. Results are not included — read them with getJob or getJobResult. Jobs disappear 24 hours after they finish. Read-only.',
        tags: ['jobs'],
        response: listJobsResponses.response,
      },
      config: { responseSchemas: listJobsResponses.check },
    },
    listJobs(fastify)
  );

  fastify.get(
    '/v1/jobs/:id',
    {
      schema: {
        ...requestSchemas({ params: jobIdParam }),
        operationId: 'getJob',
        summary: 'Get a job and its status',
        description:
          'Returns one job: status (QUEUED, RUNNING, SUCCEEDED, FAILED), timestamps, the input, an RFC 7807 `error` when it FAILED, and for `report.generate` the report JSON inline as `result` once it SUCCEEDED. Poll every few seconds until the status is final. 404 if the job does not exist, has expired, or was created by someone else. Read-only.',
        tags: ['jobs'],
        response: getJobResponses.response,
      },
      config: { responseSchemas: getJobResponses.check },
    },
    getJob(fastify)
  );

  fastify.get(
    '/v1/jobs/:id/result',
    {
      schema: {
        ...requestSchemas({ params: jobIdParam }),
        operationId: 'getJobResult',
        summary: 'Download the result of a finished job',
        description:
          'Returns what the synchronous endpoint would have: the file for `report.export` (Content-Type and Content-Disposition set) or the report JSON for `report.generate`. 409 while the job is QUEUED or RUNNING, or if it FAILED (see getJob for the error). 404 if the job does not exist, has expired, or was created by someone else. Read-only.',
        tags: ['jobs'],
        response: jobResultDocs,
      },
    },
    getJobResult(fastify)
  );
}
