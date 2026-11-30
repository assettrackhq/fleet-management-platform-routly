import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { withPerformanceLog } from '../../lib/logger/performance.js';
import { getBrandingSettings } from '../branding.js';
import { resolveReportLocale } from '../driving/timezone.js';
import { exportToCsv, exportToExcel } from '../exporters.js';
import { getLogoAsBase64 } from '../logoUpload.js';
import { exportToPdf, type PdfBrandingSettings } from '../pdf/exporter.js';
import { generateDrivingScoreReport, generateViolationsReport } from './driving.js';
import { generateEventsReport } from './events.js';
import { generateMaintenanceReport } from './maintenance.js';
import { generateObjectsReport } from './objects.js';
import { withSensorStats } from './sensorStatColumns.js';
import type { Report, ReportConfig } from './types.js';

/**
 * One report request, from body to rows to file.
 *
 * `POST /v1/reports/generate`, `POST /v1/reports/export` and the job runner
 * behind `POST /v1/jobs` all answer the same request. The same thirty lines in
 * each of the two routes — body to config, config to generator, report to
 * file — and a third copy in the runner would leave one nobody remembered to
 * change. They all come through here; what
 * differs between them is only who is asking and when.
 */

/** The body both report endpoints accept, after their Zod schema has run. */
export interface ReportRequestBody {
  reportType: ReportConfig['reportType'];
  rowGroupBy: ReportConfig['rowGroupBy'];
  eventTypes: string[];
  columns: string[];
  from: string;
  to: string;
  vehicleIds?: string[];
  groupIds?: string[];
  driverIds?: string[];
  performerIds?: string[];
  geofenceIds?: string[];
  geofenceMode?: 'inside' | 'outside';
  severities?: string[];
  minValue?: number;
}

/** What the access check left of the requested vehicles and groups. */
export interface ReportScope {
  vehicleIds?: string[];
  groupIds?: string[];
  restrictedToEmptyScope?: boolean;
}

export type ReportFileFormat = 'csv' | 'xlsx' | 'pdf';

export interface ReportFile {
  content: string | Buffer;
  contentType: string;
  fileName: string;
}

/**
 * The generator config for a validated body and an already-checked scope.
 *
 * `userId` picks the time zone and language — the requester's own preference,
 * which for a job is the person who created it, not whoever runs the worker.
 */
export async function buildReportConfig(
  prisma: PrismaClient,
  data: ReportRequestBody,
  scope: ReportScope,
  organizationId: string,
  userId: string | undefined
): Promise<ReportConfig> {
  return {
    reportType: data.reportType,
    rowGroupBy: data.rowGroupBy,
    eventTypes: data.eventTypes,
    columns: data.columns,
    from: new Date(data.from),
    to: new Date(data.to),
    vehicleIds: scope.vehicleIds,
    groupIds: scope.groupIds,
    driverIds: data.driverIds,
    performerIds: data.performerIds,
    geofenceIds: data.geofenceIds,
    geofenceMode: data.geofenceMode,
    severities: data.severities,
    minValue: data.minValue,
    // SECURITY: Always pass organizationId to prevent cross-tenant access
    organizationId,
    // SECURITY: empty RBAC scope → empty report (never an unfiltered query).
    restrictedToEmptyScope: scope.restrictedToEmptyScope,
    ...(await resolveReportLocale(prisma, userId)),
  };
}

/**
 * The generator the report type calls for. The scheduled runner calls this
 * directly — it has no request to time the run under — and `runReport` wraps
 * it for the routes.
 */
export function generateReport(prisma: PrismaClient, config: ReportConfig): Promise<Report> {
  if (config.reportType === 'OBJECTS') return generateObjectsReport(prisma, config);
  if (config.reportType === 'DRIVING_SCORE') return generateDrivingScoreReport(prisma, config);
  if (config.reportType === 'VIOLATIONS') return generateViolationsReport(prisma, config);
  if (config.reportType === 'MAINTENANCE') return generateMaintenanceReport(prisma, config);
  return generateEventsReport(prisma, config);
}

/** Run the generator the report type calls for, timed under `operation`. */
export function runReport(
  fastify: FastifyInstance,
  config: ReportConfig,
  operation: string
): Promise<Report> {
  return withPerformanceLog(
    fastify,
    operation,
    async () => withSensorStats(fastify, await generateReport(fastify.prisma, config), config),
    { rowCount: config.vehicleIds?.length }
  );
}

/**
 * A generated report as a file body, in the saved columns whatever the format.
 *
 * Branding is asked for only when the format is PDF: the routes read the
 * organisation's, logo included, while the scheduler has no request to read
 * overrides from and passes the defaults plus the organisation name.
 */
export async function renderReportContent(
  report: Report,
  options: { format: ReportFileFormat; columns: string[] },
  pdfBranding: () => Promise<PdfBrandingSettings>
): Promise<Omit<ReportFile, 'fileName'>> {
  const { format, columns } = options;
  if (format === 'csv') {
    return { content: exportToCsv(report, { columns }), contentType: 'text/csv; charset=utf-8' };
  }
  if (format === 'pdf') {
    return {
      content: await exportToPdf(report, await pdfBranding(), columns.length ? columns : undefined),
      contentType: 'application/pdf',
    };
  }
  return {
    content: await exportToExcel(report, { columns }),
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}

/** A generated report as a download; the PDF carries the organisation's branding. */
export async function renderReportFile(
  fastify: FastifyInstance,
  report: Report,
  options: { format: ReportFileFormat; columns: string[]; organizationId: string }
): Promise<ReportFile> {
  const { format, organizationId } = options;
  const timestamp = new Date().toISOString().slice(0, 10);
  const fileName = `report-${report.type.toLowerCase()}-${timestamp}.${format}`;

  const content = await renderReportContent(report, options, async () => {
    const branding = await getBrandingSettings(fastify, organizationId);
    // A dead logo URL must not fail the export: the runner already goes
    // logo-less, and the interactive path does the same.
    const logoBase64 = branding.logoUrl
      ? await getLogoAsBase64(branding.logoUrl).catch((error: unknown) => {
          fastify.log.warn({ err: error }, 'Report logo unreadable, exporting without it');
          return null;
        })
      : null;
    return { ...branding, logoBase64 };
  });
  return { ...content, fileName };
}
