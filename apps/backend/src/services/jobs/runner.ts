import type { Job, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from '../../plugins/errorHandler.js';
import { jobFileKey, localAttachmentStorage, removeObjects } from '../storage/index.js';
import { runJob } from './kinds.js';

/**
 * The in-process worker behind `/v1/jobs`.
 *
 * // note: this is a poller over the `Job` table, not a queue. Claiming is a
 * guarded `UPDATE … WHERE status = 'QUEUED'`, so any number of instances can
 * poll without two running the same job, and a job survives a restart because
 * it lives in Postgres. What it does not have is priorities, retries with
 * backoff, or a separate worker fleet: a heavy export competes with the API on
 * the same event loop. The upgrade path is BullMQ (Redis is already here) or a
 * dedicated worker process consuming the same table.
 */

/** How long a finished job — and its result — stays readable. */
export const JOB_RETENTION_MS = 24 * 60 * 60 * 1000;

/**
 * How many jobs one organisation may have QUEUED or RUNNING at once; the next
 * is refused with 429 (`routes/jobs/handlers.ts`).
 *
 * The runner takes the oldest queued job first, whoever it belongs to, two at
 * a time. Without a ceiling, one script looping on `POST /v1/jobs` fills the
 * table and every other organisation's export waits behind it. Ten is well
 * above what a person, or an agent polling for its results, has in flight.
 */
export const MAX_ACTIVE_JOBS_PER_ORG = 10;

export interface JobRunner {
  /** Fill the free slots with queued jobs; resolves when those jobs finish. */
  tick(): Promise<void>;
  /** `tick` for a timer: never overlaps itself, never throws. */
  poll(): void;
}

/** The RFC 7807 body a failed job carries, as the route would have answered. */
function jobProblem(jobId: string, error: unknown): Prisma.InputJsonValue {
  const instance = `/v1/jobs/${jobId}`;
  if (error instanceof AppError && error.statusCode < 500) {
    return {
      type: `https://httpstatuses.com/${error.statusCode}`,
      title: 'Client Error',
      status: error.statusCode,
      detail: error.message,
      instance,
      errorCode: error.errorCode,
    };
  }
  if (error instanceof ZodError) {
    return {
      type: 'https://httpstatuses.com/400',
      title: 'Validation Error',
      status: 400,
      detail: 'The job input failed validation',
      instance,
      errorCode: 'VALIDATION_ERROR',
    };
  }
  return {
    type: 'https://httpstatuses.com/500',
    title: 'Internal Server Error',
    status: 500,
    detail: 'The job failed unexpectedly. Creating it again may succeed.',
    instance,
    errorCode: 'INTERNAL_ERROR',
  };
}

export function createJobRunner(fastify: FastifyInstance, concurrency = 2): JobRunner {
  const prisma = fastify.prisma;
  let active = 0;
  let polling = false;

  /** Oldest queued job first; a lost race just means looking again. */
  async function claimNext(): Promise<Job | null> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const next = await prisma.job.findFirst({
        where: { status: 'QUEUED' },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      if (!next) return null;
      const claimed = await prisma.job.updateMany({
        where: { id: next.id, status: 'QUEUED' },
        data: { status: 'RUNNING', startedAt: new Date() },
      });
      if (claimed.count === 1) return prisma.job.findUnique({ where: { id: next.id } });
    }
    return null;
  }

  /** Guarded on RUNNING, so a job the sweeper already gave up on stays failed. */
  async function finish(id: string, data: Prisma.JobUpdateManyMutationInput): Promise<number> {
    const finishedAt = new Date();
    const { count } = await prisma.job.updateMany({
      where: { id, status: 'RUNNING' },
      data: { ...data, finishedAt, expiresAt: new Date(finishedAt.getTime() + JOB_RETENTION_MS) },
    });
    return count;
  }

  async function execute(job: Job): Promise<void> {
    try {
      const outcome = await runJob(fastify, job);
      // The file goes to storage first; the row only ever names an object that exists.
      const storage = localAttachmentStorage();
      const storageKey = outcome.file
        ? jobFileKey(job.organizationId, job.id, outcome.file.fileName)
        : undefined;
      if (outcome.file && storageKey) {
        await storage.put(storageKey, Buffer.from(outcome.file.content), outcome.file.contentType);
      }
      const recorded = await finish(job.id, {
        status: 'SUCCEEDED',
        result: outcome.result,
        storageKey,
        fileName: outcome.file?.fileName,
        contentType: outcome.file?.contentType,
      });
      // The sweeper had already given the job up: nothing points at the object.
      if (!recorded && storageKey) await removeObjects(storage, [storageKey]);
    } catch (error) {
      fastify.log.warn({ err: error, jobId: job.id, kind: job.kind }, 'Job failed');
      await finish(job.id, { status: 'FAILED', error: jobProblem(job.id, error) }).catch(
        (finishError: unknown) => {
          fastify.log.error({ err: finishError, jobId: job.id }, 'Could not record job failure');
        }
      );
    }
  }

  /** Claim jobs into the free slots; returns the runs it started. */
  async function fill(): Promise<Promise<void>[]> {
    const started: Promise<void>[] = [];
    while (active < concurrency) {
      const job = await claimNext();
      if (!job) break;
      active += 1;
      started.push(
        execute(job).finally(() => {
          active -= 1;
        })
      );
    }
    return started;
  }

  async function tick(): Promise<void> {
    await Promise.all(await fill());
  }

  function poll(): void {
    if (polling) return;
    polling = true;
    // Only the claiming is serialised; the jobs it starts run on after it.
    fill()
      .catch((error: unknown) => fastify.log.error({ err: error }, 'Job poll failed'))
      .finally(() => {
        polling = false;
      });
  }

  return { tick, poll };
}
