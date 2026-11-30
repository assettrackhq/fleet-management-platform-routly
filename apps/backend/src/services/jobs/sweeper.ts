import type { PrismaClient } from '@prisma/client';
import { sweepReportResults } from '../reports/runs/index.js';
import { localAttachmentStorage, removeObjects } from '../storage/index.js';
import { JOB_RETENTION_MS } from './runner.js';

/**
 * Housekeeping for the `Job` table.
 *
 * Two things go wrong without it. Results pile up — an export is a file in a
 * row — so a job is deleted once its `expiresAt` has passed. And an instance
 * that dies mid-job leaves the row RUNNING forever, with a client polling it
 * forever; past `STALE_AFTER_MS` the job is failed with a 500 problem, which
 * tells the client to create it again.
 *
 * // note: fifteen minutes is far beyond any report the date-range limit
 * allows today. A job kind that legitimately runs longer would need a
 * heartbeat column instead of `startedAt`.
 */

const STALE_AFTER_MS = 15 * 60 * 1000;

export interface SweepSummary {
  expired: number;
  abandoned: number;
}

export async function sweepJobs(prisma: PrismaClient, now = new Date()): Promise<SweepSummary> {
  await sweepReportResults(prisma, now);
  await prisma.reportRun.updateMany({
    where: {
      OR: [
        { status: 'RUNNING', startedAt: { lt: new Date(now.getTime() - STALE_AFTER_MS) } },
        { status: 'QUEUED', createdAt: { lt: new Date(now.getTime() - JOB_RETENTION_MS) } },
      ],
    },
    data: { status: 'FAILED', finishedAt: now, error: 'The report job stopped without finishing' },
  });
  const abandoned = await prisma.job.updateMany({
    where: { status: 'RUNNING', startedAt: { lt: new Date(now.getTime() - STALE_AFTER_MS) } },
    data: {
      status: 'FAILED',
      finishedAt: now,
      expiresAt: new Date(now.getTime() + JOB_RETENTION_MS),
      error: {
        type: 'https://httpstatuses.com/500',
        title: 'Internal Server Error',
        status: 500,
        detail: 'The job stopped without finishing. Creating it again may succeed.',
        errorCode: 'JOB_ABANDONED',
      },
    },
  });

  // A RUNNING job gets a fresh expiry when it finishes; never pull one from
  // under the worker that is still writing it.
  const due = await prisma.job.findMany({
    where: { expiresAt: { lt: now }, status: { not: 'RUNNING' } },
    select: { id: true, storageKey: true },
  });
  const expired = await prisma.job.deleteMany({
    where: { id: { in: due.map((job) => job.id) }, status: { not: 'RUNNING' } },
  });
  // After the rows are gone, and best-effort: an orphan file is a leak, a row
  // without its file is a broken download.
  await removeObjects(
    localAttachmentStorage(),
    due.map((job) => job.storageKey)
  );

  return { expired: expired.count, abandoned: abandoned.count };
}
