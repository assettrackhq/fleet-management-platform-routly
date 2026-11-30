import type { Job, Prisma } from '@prisma/client';
import { jobRequestBody } from './kinds.js';
import { JOB_KIND_WIRE } from './values.js';

/**
 * A job as the API shows it.
 *
 * The file never travels in this shape — it is `GET /v1/jobs/{id}/result` —
 * and the JSON result only on the single-job read, so a list of twenty export
 * jobs is twenty small objects rather than twenty reports.
 */

/** Every column but the heavy ones; the list reads this. */
export const JOB_SUMMARY_SELECT = {
  id: true,
  kind: true,
  status: true,
  input: true,
  error: true,
  fileName: true,
  contentType: true,
  createdAt: true,
  startedAt: true,
  finishedAt: true,
  expiresAt: true,
} satisfies Prisma.JobSelect;

/** The single-job read adds the JSON result. */
export const JOB_DETAIL_SELECT = { ...JOB_SUMMARY_SELECT, result: true } satisfies Prisma.JobSelect;

type JobSummary = Pick<Job, keyof typeof JOB_SUMMARY_SELECT> & { result?: Job['result'] };

const iso = (date: Date | null) => (date ? date.toISOString() : null);

export function toApiJob(job: JobSummary) {
  const done = job.status === 'SUCCEEDED';
  return {
    id: job.id,
    kind: JOB_KIND_WIRE[job.kind],
    status: job.status,
    input: jobRequestBody(job),
    createdAt: job.createdAt.toISOString(),
    startedAt: iso(job.startedAt),
    finishedAt: iso(job.finishedAt),
    expiresAt: job.expiresAt.toISOString(),
    error: job.error ?? null,
    resultUrl: done ? `/v1/jobs/${job.id}/result` : null,
    fileName: job.fileName,
    contentType: job.contentType,
    ...(job.result !== undefined && { result: done ? job.result : null }),
  };
}
