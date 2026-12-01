import type { Prisma, PrismaClient, ReportTemplate } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import type { TelemetryStore } from 'fleet-telematics-engine';
import { generateReportSchema } from '../apiSchemas.js';
import { type DeliveryOutcome, deliverReport, type ReportMailTransport } from '../delivery.js';
import { ownerReportScope } from '../ownerScope.js';
import { lastOccurrence, periodFor, type ReportSchedule } from '../schedule.js';
import { buildScheduledReport, storedRequest } from '../scheduledBuild.js';
import { removeRunResults, saveRunResult } from './resultStore.js';
import { resultExpiry } from './retention.js';

export async function executeScheduledRun(
  prisma: PrismaClient,
  saved: ReportTemplate & { organizationId: string },
  schedule: ReportSchedule,
  at: Date,
  timeZone: string,
  transport: ReportMailTransport | null,
  logger?: FastifyBaseLogger,
  telemetry?: TelemetryStore
): Promise<DeliveryOutcome> {
  const stored = storedRequest(saved.config);
  const runAt = lastOccurrence(schedule, at, timeZone);
  const period = periodFor(schedule, runAt, timeZone);
  const parameters = {
    ...stored,
    reportType: saved.reportType,
    rowGroupBy: saved.rowGroupBy,
    from: period.from.toISOString(),
    to: period.to.toISOString(),
  };
  const run = await prisma.reportRun.create({
    data: {
      organizationId: saved.organizationId,
      templateId: saved.id,
      templateName: saved.name,
      trigger: 'SCHEDULE',
      requestedById: saved.createdById,
      parameters: parameters as unknown as Prisma.InputJsonObject,
      status: 'RUNNING',
      startedAt: at,
    },
  });
  let outcome: DeliveryOutcome;
  try {
    const scope = await ownerReportScope(
      prisma,
      { userId: saved.createdById ?? '', organizationId: saved.organizationId },
      stored
    );
    if (!scope) {
      const error = 'Not run: the report owner is no longer a member of the organisation';
      await prisma.reportRun.updateMany({
        where: { id: run.id, status: 'RUNNING' },
        data: { status: 'FAILED', finishedAt: new Date(), error },
      });
      return { status: 'skipped', sent: 0, error };
    }
    const body = generateReportSchema.parse(parameters);
    await prisma.reportRun.update({
      where: { id: run.id },
      data: { parameters: { ...body, ...scope } as unknown as Prisma.InputJsonObject },
    });
    const built = await buildScheduledReport(
      prisma,
      saved,
      { ...body, format: stored.format },
      scope,
      period,
      timeZone,
      telemetry ? { telemetry, log: logger } : undefined
    );
    const finishedAt = new Date();
    const result = await saveRunResult(saved.organizationId, run.id, built.report);
    const finished = await prisma.reportRun.updateMany({
      where: { id: run.id, status: 'RUNNING' },
      data: {
        status: 'SUCCEEDED',
        finishedAt,
        rowCount: built.report.rows.length,
        ...result,
        resultExpiresAt: await resultExpiry(prisma, saved.organizationId, finishedAt),
      },
    });
    if (!finished.count) await removeRunResults([result.resultStorageKey]);
    outcome = await deliverReport(
      saved,
      schedule,
      runAt,
      async () => built,
      transport,
      logger,
      timeZone
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger?.error({ reportId: saved.id, err: error }, 'Scheduled report failed');
    await prisma.reportRun.updateMany({
      where: { id: run.id, status: 'RUNNING' },
      data: { status: 'FAILED', finishedAt: new Date(), error: message },
    });
    outcome = { status: 'failed', sent: 0, error: message };
  }
  // Missing transport and build failure still give every recipient a receipt.
  const deliveries =
    outcome.deliveries ??
    saved.recipients.map((recipient) => ({
      recipient,
      status: 'FAILED' as const,
      error: outcome.error ?? 'Not delivered',
      sentAt: null,
    }));
  if (deliveries.length)
    await prisma.reportRunDelivery.createMany({
      data: deliveries.map((delivery) => ({
        ...delivery,
        organizationId: saved.organizationId,
        runId: run.id,
      })),
    });
  return outcome;
}
