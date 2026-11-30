import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { BusinessEvent, businessLog } from '../../lib/logger/business.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { toApiReport } from '../../services/reports/apiReport.js';
import { generateReportSchema } from '../../services/reports/apiSchemas.js';
import { applyReportRbac } from '../../services/reports/rbac.js';
import { buildReportConfig, runReport } from '../../services/reports/request.js';
import { reportGenerateResponses } from './responses.js';

/**
 * Report generation route (JSON)
 */
export async function registerGenerateRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/reports/generate
   * Generate a report (returns JSON)
   */
  fastify.post(
    '/v1/reports/generate',
    {
      schema: {
        ...requestSchemas({ body: generateReportSchema }),
        operationId: 'generateReport',
        summary: 'Generate a report',
        description:
          'Runs a report (OBJECTS, EVENTS, DRIVING_SCORE or VIOLATIONS) over a date range and returns the rows as JSON. Results are limited to vehicles the caller may access; an out-of-scope vehicleIds/groupIds value returns 403. The period must not exceed the maximum range. Audit-logged; stores nothing.',
        tags: ['reports'],
        response: reportGenerateResponses.response,
      },
      config: { responseSchemas: reportGenerateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const data = generateReportSchema.parse(request.body);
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
      const report = await runReport(fastify, config, 'report.generate');

      businessLog(fastify, {
        event: BusinessEvent.REPORT_GENERATED,
        organizationId,
        data: {
          reportType: config.reportType,
          rowGroupBy: config.rowGroupBy,
        },
      });

      auditLog(fastify, {
        action: AuditAction.REPORT_GENERATED,
        actor: buildAuditActor(request),
        target: { type: 'report', id: config.reportType },
        result: 'success',
      });

      return reply.send(toApiReport(report));
    }
  );
}
