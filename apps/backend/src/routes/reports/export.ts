import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { BusinessEvent, businessLog } from '../../lib/logger/business.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { exportReportSchema } from '../../services/reports/apiSchemas.js';
import { applyReportRbac } from '../../services/reports/rbac.js';
import { buildReportConfig, renderReportFile, runReport } from '../../services/reports/request.js';

/**
 * Report export route (file download)
 */
export async function registerExportRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/reports/export
   * Export a report (returns file)
   */
  fastify.post(
    '/v1/reports/export',
    {
      schema: {
        ...requestSchemas({ body: exportReportSchema }),
        operationId: 'exportReport',
        summary: 'Export a report as a file',
        description:
          'Runs the same report as generateReport and returns it as a downloadable file: csv, xlsx (default) or pdf (branded with the organization logo). Same access scoping and date-range limit as generateReport. Audit-logged; the response is binary, not JSON.',
        tags: ['reports'],
        // File download (csv/xlsx/pdf): described for the docs only, never
        // runtime-checked — the onSend hook skips non-JSON payloads.
        response: {
          200: {
            description: 'Report file download (csv, xlsx or pdf)',
            type: 'string',
            format: 'binary',
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const data = exportReportSchema.parse(request.body);
      const organizationId = requireOrganizationId(request);

      // RBAC: enforce/scope the requested vehicle & group ids.
      const scoped = await applyReportRbac(fastify, request, {
        vehicleIds: data.vehicleIds,
        groupIds: data.groupIds,
      });

      const config = await buildReportConfig(
        fastify.prisma,
        data,
        scoped,
        organizationId,
        request.userId
      );
      const report = await runReport(fastify, config, 'report.export');

      businessLog(fastify, {
        event: BusinessEvent.REPORT_GENERATED,
        organizationId,
        data: {
          reportType: config.reportType,
          rowGroupBy: config.rowGroupBy,
          format: data.format,
        },
      });

      auditLog(fastify, {
        action: AuditAction.REPORT_EXPORTED,
        actor: buildAuditActor(request),
        target: { type: 'report', id: config.reportType },
        result: 'success',
      });

      const file = await renderReportFile(fastify, report, {
        format: data.format,
        columns: data.columns,
        organizationId,
      });
      return reply
        .header('Content-Type', file.contentType)
        .header('Content-Disposition', `attachment; filename="${file.fileName}"`)
        .send(file.content);
    }
  );
}
