import type { Job } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { generateReportSchema } from '../apiSchemas.js';
import { buildReportConfig, type ReportScope, runReport } from '../request.js';
import { removeRunResults, saveRunResult } from './resultStore.js';
import { resultExpiry } from './retention.js';

interface RunJobInput {
  runId: string;
  request: Record<string, unknown>;
  scope: ReportScope;
}

export async function executeReportRun(app: FastifyInstance, job: Job) {
  const input = job.input as unknown as RunJobInput;
  const where = { id: input.runId, organizationId: job.organizationId };
  const claimed = await app.prisma.reportRun.updateMany({
    where: { ...where, status: 'QUEUED' },
    data: { status: 'RUNNING', startedAt: new Date() },
  });
  if (!claimed.count) throw new Error('Report run is no longer queued');
  const saved = await app.prisma.reportRun.findFirst({ where, select: { templateId: true } });
  const updateTemplate = async (lastStatus: string, lastError: string | null, lastRunAt: Date) => {
    if (saved?.templateId)
      await app.prisma.reportTemplate.updateMany({
        where: { id: saved.templateId, organizationId: job.organizationId },
        data: { lastRunAt, lastStatus, lastError },
      });
  };
  try {
    const body = generateReportSchema.parse(input.request);
    const config = await buildReportConfig(
      app.prisma,
      body,
      input.scope,
      job.organizationId,
      job.createdById
    );
    const report = await runReport(app, config, 'report.run');
    const finishedAt = new Date();
    const stored = await saveRunResult(job.organizationId, input.runId, report);
    const finished = await app.prisma.reportRun.updateMany({
      where: { ...where, status: 'RUNNING' },
      data: {
        status: 'SUCCEEDED',
        finishedAt,
        rowCount: report.rows.length,
        ...stored,
        resultExpiresAt: await resultExpiry(app.prisma, job.organizationId, finishedAt),
      },
    });
    if (finished.count) await updateTemplate('succeeded', null, finishedAt);
    // The sweeper gave the run up while it was running: nothing points at the object.
    else await removeRunResults([stored.resultStorageKey]);
    return { result: { runId: input.runId } };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Report generation failed';
    const finishedAt = new Date();
    const failed = await app.prisma.reportRun.updateMany({
      where: { ...where, status: 'RUNNING' },
      data: {
        status: 'FAILED',
        finishedAt,
        error: message,
      },
    });
    if (failed.count) await updateTemplate('failed', message, finishedAt);
    throw error;
  }
}
