import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { generateReportSchema } from '../../services/reports/apiSchemas.js';
import { applyReportRbac } from '../../services/reports/rbac.js';
import { serializeRun } from '../../services/reports/runs/index.js';
import { findRunnableTemplate, queueTemplateRun } from '../../services/reports/runs/store.js';
import { notFound, unauthorized } from '../../utils/httpErrors.js';
import { runRequestSchema } from './runSchemas.js';
import { templateIdParam } from './templateSchemas.js';

export async function createRun(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrganizationId(request);
  const userId = request.userId;
  if (!userId) unauthorized();
  const { id } = templateIdParam.parse(request.params);
  const saved = await findRunnableTemplate(app.prisma, id, organizationId);
  if (!saved) notFound('Report template not found');
  const overrides = runRequestSchema.parse(request.body ?? {});
  const to = new Date();
  const days =
    saved.defaultPeriod === 'LAST_30_DAYS' ? 30 : saved.defaultPeriod === 'LAST_7_DAYS' ? 7 : 1;
  const body = generateReportSchema.parse({
    ...(saved.config as Prisma.JsonObject),
    reportType: saved.reportType,
    rowGroupBy: saved.rowGroupBy,
    from: new Date(to.getTime() - days * 86_400_000).toISOString(),
    to: to.toISOString(),
    ...overrides,
  });
  const scope = await applyReportRbac(app, request, body);
  const parameters = { ...body, ...scope } as unknown as Prisma.InputJsonObject;
  // Same cap as /jobs.
  const run = await queueTemplateRun(
    app.prisma,
    {
      organizationId,
      userId,
      apiKeyId: request.apiKeyId,
      templateId: id,
      templateName: saved.name,
      parameters,
      request: body,
      scope,
    },
    () => reply.header('retry-after', '30')
  );
  app.jobs.wake();
  return reply.code(202).send(serializeRun(run));
}
