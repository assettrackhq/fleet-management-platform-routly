import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../../plugins/errorHandler.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { decodeCursor, encodeCursor } from '../../services/records/timelineCursor.js';
import { getColumns } from '../../services/reports/columns.js';
import { renderReportFile } from '../../services/reports/request.js';
import { loadRunResult, serializeRun } from '../../services/reports/runs/index.js';
import {
  findRunWithTemplateOwner,
  findTemplateOwner,
  listTemplateRuns,
} from '../../services/reports/runs/store.js';
import { SENSOR_STAT_COLUMN_KEYS } from '../../services/reports/sensorStatColumns.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/httpErrors.js';
import { runResultAccess } from './runAccess.js';
import { runExportQuery, runIdParam, runListQuery } from './runSchemas.js';
import { templateIdParam } from './templateSchemas.js';

export async function listRuns(app: FastifyInstance, request: FastifyRequest) {
  const organizationId = requireOrganizationId(request);
  const { id } = templateIdParam.parse(request.params);
  const template = await findTemplateOwner(app.prisma, id, organizationId);
  if (!template) notFound('Report template not found');
  const canReadResult = await runResultAccess(app, request);
  const { limit, cursor, status, trigger } = runListQuery.parse(request.query);
  const after = decodeCursor(cursor);
  if (cursor && !after) badRequest('Invalid cursor');
  const rows = await listTemplateRuns(app.prisma, {
    organizationId,
    templateId: id,
    status,
    trigger,
    after,
    limit,
  });
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    data: page.map((row) => serializeRun(row, null, !canReadResult(row, template.createdById))),
    nextCursor:
      rows.length > limit && last
        ? encodeCursor({ id: last.id, at: last.createdAt.toISOString() })
        : null,
  };
}

async function findRun(app: FastifyInstance, request: FastifyRequest) {
  const { runId } = runIdParam.parse(request.params);
  const row = await findRunWithTemplateOwner(app.prisma, runId, requireOrganizationId(request));
  if (!row) notFound('Report run not found');
  const { template, ...run } = row;
  const canReadResult = await runResultAccess(app, request);
  return { run, resultRestricted: !canReadResult(run, template?.createdById) };
}
export async function getRun(app: FastifyInstance, request: FastifyRequest) {
  const { run, resultRestricted } = await findRun(app, request);
  const report = resultRestricted ? null : await loadRunResult(run.resultStorageKey);
  return serializeRun(run, report, resultRestricted);
}
export async function exportRun(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { run: row, resultRestricted } = await findRun(app, request);
  if (resultRestricted) forbidden('You cannot access this report result');
  if (row.resultExpiresAt && row.resultExpiresAt.getTime() <= Date.now())
    throw new AppError(410, 'REPORT_RESULT_EXPIRED', 'Report result expired');
  const report = await loadRunResult(row.resultStorageKey);
  if (!report) conflict('Report result is not available');
  const query = runExportQuery.parse(request.query);
  const columns = query.columns?.split(',') ?? report.config.columns;
  const available = new Set([
    ...getColumns(report).map((col) => col.key),
    ...(report.type === 'DRIVING_SCORE' ? ['criteria'] : []),
    ...(report.type === 'EVENTS' ? ['sensors'] : []),
    ...(report.type === 'OBJECTS' ? ['avgSpeed'] : []),
    ...(report.type === 'OBJECTS' && report.config.rowGroupBy === 'VEHICLE'
      ? SENSOR_STAT_COLUMN_KEYS
      : []),
  ]);
  if (columns.some((key) => !available.has(key))) badRequest('Unknown report column');
  if (columns.length && !getColumns(report, columns).length)
    badRequest('No exportable columns selected');
  const file = await renderReportFile(app, report, {
    format: query.format,
    columns,
    organizationId: row.organizationId,
  });
  return reply
    .header('content-type', file.contentType)
    .header('content-disposition', `attachment; filename="${file.fileName}"`)
    .send(file.content);
}
