import type { PrismaClient, ReportTemplate } from '@prisma/client';
import { getDefaultBrandingSettings } from '../branding.js';
import type { BuiltReportFile } from './delivery.js';
import {
  buildReportConfig,
  generateReport,
  type ReportFileFormat,
  type ReportRequestBody,
  type ReportScope,
  renderReportContent,
} from './request.js';
import { type SensorStatDeps, withSensorStats } from './sensorStatColumns.js';
import type { Report } from './types.js';

export type StoredRequest = Partial<ReportRequestBody> & { format?: string };

/** The stored config, as the request body it was saved from. */
export function storedRequest(config: ReportTemplate['config']): StoredRequest {
  return (config ?? {}) as StoredRequest;
}

/**
 * One scheduled run, from the stored config to the attachment — through the
 * same config builder, generator and renderer as the routes, so the file
 * carries the saved columns in every format.
 */
export async function buildScheduledReport(
  prisma: PrismaClient,
  saved: ReportTemplate & { organizationId: string },
  stored: StoredRequest,
  scope: ReportScope,
  period: { from: Date; to: Date },
  timeZone: string,
  stats?: Pick<SensorStatDeps, 'telemetry' | 'log'>
): Promise<{ file: BuiltReportFile; report: Report }> {
  // Saved configs predate defaults: a config written when the UI omitted
  // empty arrays would crash generators on `undefined.length`. The
  // interactive path gets these from zod defaults; the scheduler applies the
  // same ones here. The generator follows the saved row's type, which the
  // save route checked against the report-type enum (the column is a string).
  const body: ReportRequestBody = {
    ...stored,
    reportType: saved.reportType as ReportRequestBody['reportType'],
    rowGroupBy: stored.rowGroupBy ?? 'VEHICLE',
    eventTypes: stored.eventTypes ?? [],
    columns: stored.columns ?? [],
    from: period.from.toISOString(),
    to: period.to.toISOString(),
  };
  // No request to read a preference from: the owner's stands in.
  const config = await buildReportConfig(
    prisma,
    body,
    scope,
    saved.organizationId,
    saved.createdById ?? undefined
  );
  config.timeZone = timeZone;
  const generated = await generateReport(prisma, config);
  const report = await withSensorStats(
    { prisma, telemetry: stats?.telemetry, log: stats?.log },
    generated,
    config
  );

  // The builder chooses the attachment flavour; the default stays CSV.
  const format: ReportFileFormat =
    stored.format === 'pdf' || stored.format === 'xlsx' ? stored.format : 'csv';
  const { content, contentType } = await renderReportContent(
    report,
    { format, columns: config.columns },
    async () => {
      const org = await prisma.organization.findUnique({
        where: { id: saved.organizationId },
        select: { name: true },
      });
      return { ...getDefaultBrandingSettings(), companyName: org?.name };
    }
  );
  return { file: { content, contentType, extension: format }, report };
}
