import { JobKind, type Prisma, type PrismaClient } from '@prisma/client';
import { AppError } from '../../../plugins/errorHandler.js';
import { JOB_RETENTION_MS, MAX_ACTIVE_JOBS_PER_ORG } from '../../jobs/runner.js';
import { olderThan } from '../../records/timelineCursor.js';
import { visibleTemplates } from '../templateStore.js';
import { includeRunDetails } from './serialization.js';

/** A template as an organisation may run it: its own or a system default. */
export function findRunnableTemplate(prisma: PrismaClient, id: string, organizationId: string) {
  return prisma.reportTemplate.findFirst({
    where: { id, ...visibleTemplates(organizationId) },
  });
}

export function findTemplateOwner(prisma: PrismaClient, id: string, organizationId: string) {
  return prisma.reportTemplate.findFirst({
    where: { id, ...visibleTemplates(organizationId) },
    select: { createdById: true },
  });
}

/** One page of a template's runs, newest first, plus one row to tell whether another page follows. */
export function listTemplateRuns(
  prisma: PrismaClient,
  filter: {
    organizationId: string;
    templateId: string;
    status?: Prisma.ReportRunWhereInput['status'];
    trigger?: Prisma.ReportRunWhereInput['trigger'];
    after: Parameters<typeof olderThan>[0];
    limit: number;
  }
) {
  const { organizationId, templateId, status, trigger, after, limit } = filter;
  return prisma.reportRun.findMany({
    where: { organizationId, templateId, status, trigger, ...olderThan(after, '', 'createdAt') },
    include: includeRunDetails,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
}

export function findRunWithTemplateOwner(
  prisma: PrismaClient,
  runId: string,
  organizationId: string
) {
  return prisma.reportRun.findFirst({
    where: { id: runId, organizationId },
    include: { ...includeRunDetails, template: { select: { createdById: true } } },
  });
}

interface NewRun {
  organizationId: string;
  userId: string;
  apiKeyId: string | undefined;
  templateId: string;
  templateName: string;
  parameters: Prisma.InputJsonObject;
  request: unknown;
  scope: unknown;
}

/**
 * Queues a run and its job under the organisation's active-job cap. The
 * organisation row is locked first so concurrent template runs cannot race
 * past the cap; `onRejected` runs before the 429 is thrown.
 */
export function queueTemplateRun(prisma: PrismaClient, run: NewRun, onRejected: () => void) {
  const { organizationId, userId, apiKeyId } = run;
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "organization" WHERE id = ${organizationId}::uuid FOR UPDATE`;
    const count = await tx.job.count({
      where: { organizationId, status: { in: ['QUEUED', 'RUNNING'] } },
    });
    if (count >= MAX_ACTIVE_JOBS_PER_ORG) {
      onRejected();
      throw new AppError(429, 'TOO_MANY_ACTIVE_JOBS', 'Too many queued or running jobs');
    }
    const row = await tx.reportRun.create({
      data: {
        organizationId,
        templateId: run.templateId,
        templateName: run.templateName,
        trigger: apiKeyId ? 'API' : 'MANUAL',
        requestedById: userId,
        parameters: run.parameters,
      },
      include: includeRunDetails,
    });
    await tx.job.create({
      data: {
        organizationId,
        createdById: userId,
        apiKeyId: apiKeyId ?? null,
        kind: JobKind.report_run,
        input: {
          runId: row.id,
          request: run.request,
          scope: run.scope,
        } as unknown as Prisma.InputJsonObject,
        expiresAt: new Date(Date.now() + JOB_RETENTION_MS),
      },
    });
    return row;
  });
}
