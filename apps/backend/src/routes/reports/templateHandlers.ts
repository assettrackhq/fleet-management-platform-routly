import { isDeepStrictEqual } from 'node:util';
import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor, diffSentFields } from '../../lib/logger/audit.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { applyReportRbac } from '../../services/reports/rbac.js';
import {
  findVisibleTemplate,
  insertTemplate,
  listVisibleTemplates,
  readOrganizationTimeZone,
  removeTemplate,
  saveTemplate,
} from '../../services/reports/templateStore.js';
import { badRequest, forbidden, notFound } from '../../utils/httpErrors.js';
import { templateAccess } from './templateAccess.js';
import { createTemplateSchema, templateIdParam, updateTemplateSchema } from './templateSchemas.js';
import { serializeTemplate } from './templateSerialization.js';

export async function listTemplates(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = request.query as { reportType?: Prisma.EnumReportTypeFilter['equals'] };
  const rows = await listVisibleTemplates(
    app.prisma,
    requireOrganizationId(request),
    query.reportType
  );
  const organizationTimeZone = await readOrganizationTimeZone(
    app.prisma,
    requireOrganizationId(request)
  );
  const access = await templateAccess(app, request);
  return reply.send({
    data: rows.map((row) => serializeTemplate(row, access)),
    count: rows.length,
    organizationTimeZone,
  });
}

async function findTemplate(app: FastifyInstance, request: FastifyRequest) {
  const { id } = templateIdParam.parse(request.params);
  const row = await findVisibleTemplate(app.prisma, id, requireOrganizationId(request));
  if (!row) notFound('Report template not found');
  return row;
}

export async function getTemplate(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  return reply.send(
    serializeTemplate(await findTemplate(app, request), await templateAccess(app, request))
  );
}

export async function createTemplate(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const data = createTemplateSchema.parse(request.body);
  validateConfig(data);
  await applyReportRbac(app, request, data.config);
  const row = await insertTemplate(app.prisma, {
    ...data,
    config: data.config as Prisma.InputJsonObject,
    organizationId: requireOrganizationId(request),
    createdById: request.userId ?? request.user?.sub,
  });
  auditLog(app, {
    action: AuditAction.REPORT_TEMPLATE_CREATED,
    actor: buildAuditActor(request),
    target: { type: 'report-template', id: row.id, name: row.name },
    changes: { after: data },
    result: 'success',
  });
  return reply.code(201).send(serializeTemplate(row, await templateAccess(app, request)));
}

export async function updateTemplate(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const existing = await findTemplate(app, request);
  if (existing.isDefault || !existing.organizationId) forbidden('System templates are read-only');
  const access = await templateAccess(app, request);
  const permissions = access(existing);
  if (!permissions.canEdit) forbidden('Only the owner, managers or admins can edit this template');
  const data = updateTemplateSchema.parse(request.body);
  const deliveryChanged = diffSentFields(
    { recipients: existing.recipients, schedule: existing.schedule },
    {
      ...(data.recipients !== undefined ? { recipients: data.recipients } : {}),
      ...(data.schedule !== undefined ? { schedule: data.schedule } : {}),
    }
  );
  if (deliveryChanged && !permissions.canChangeDelivery) {
    forbidden(
      'Only the owner or callers with unrestricted vehicle access can change recipients or schedule'
    );
  }
  const parsed = createTemplateSchema.parse({
    ...existing,
    ...data,
    config: data.config ?? existing.config,
  });
  validateConfig(parsed);
  if (data.config && !isDeepStrictEqual(data.config, existing.config)) {
    await applyReportRbac(app, request, parsed.config);
  }
  const { config: sentConfig, ...fields } = data;
  const row = await saveTemplate(app.prisma, existing.id, requireOrganizationId(request), {
    ...fields,
    ...(sentConfig ? { config: sentConfig as Prisma.InputJsonObject } : {}),
  });
  auditLog(app, {
    action: AuditAction.REPORT_TEMPLATE_UPDATED,
    actor: buildAuditActor(request),
    target: { type: 'report-template', id: row.id, name: row.name },
    changes: diffSentFields<Record<string, unknown>>(existing, data),
    result: 'success',
  });
  return reply.send(serializeTemplate(row, access));
}

export async function deleteTemplate(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const row = await findTemplate(app, request);
  if (row.isDefault || !row.organizationId) forbidden('System templates are read-only');
  if (!(await templateAccess(app, request))(row).canEdit) {
    forbidden('Only the owner, managers or admins can delete this template');
  }
  await removeTemplate(app.prisma, row.id, requireOrganizationId(request));
  auditLog(app, {
    action: AuditAction.REPORT_TEMPLATE_DELETED,
    actor: buildAuditActor(request),
    target: { type: 'report-template', id: row.id, name: row.name },
    result: 'success',
  });
  return reply.code(204).send();
}

export async function duplicateTemplate(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const source = await findTemplate(app, request);
  const data = createTemplateSchema.parse({
    ...source,
    name: `${source.name} (copy)`.slice(0, 120),
  });
  validateConfig(data);
  await applyReportRbac(app, request, data.config);
  const row = await insertTemplate(app.prisma, {
    ...data,
    config: data.config as Prisma.InputJsonObject,
    schedule: null,
    recipients: [],
    organizationId: requireOrganizationId(request),
    createdById: request.userId ?? request.user?.sub,
  });
  auditLog(app, {
    action: AuditAction.REPORT_TEMPLATE_DUPLICATED,
    actor: buildAuditActor(request),
    target: { type: 'report-template', id: row.id, name: row.name },
    changes: { after: { sourceId: source.id } },
    result: 'success',
  });
  return reply.code(201).send(serializeTemplate(row, await templateAccess(app, request)));
}

function validateConfig(data: {
  reportType: string;
  rowGroupBy: string;
  config: { reportType: string; rowGroupBy: string };
}): void {
  if (data.reportType !== data.config.reportType || data.rowGroupBy !== data.config.rowGroupBy) {
    badRequest('Config reportType and rowGroupBy must match the template');
  }
}
