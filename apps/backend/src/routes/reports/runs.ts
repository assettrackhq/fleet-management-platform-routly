import type { FastifyInstance, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { assertRequestScope } from '../../lib/rbac/apiScopes.js';
import { forbidden } from '../../utils/httpErrors.js';
import { createRun } from './runCreate.js';
import { exportRun, getRun, listRuns } from './runRead.js';
import {
  runCreateResponses,
  runDetailResponses,
  runExportQuery,
  runIdParam,
  runListQuery,
  runListResponses,
  runRequestSchema,
} from './runSchemas.js';
import { templateIdParam } from './templateSchemas.js';

export async function registerRunRoutes(app: FastifyInstance) {
  // Reports are available to every member role, like generate/template reads.
  const guard = async (request: FastifyRequest) => {
    if (!['USER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(request.role ?? '')) forbidden();
    assertRequestScope(request);
  };
  app.post(
    '/v1/reports/templates/:id/runs',
    {
      preHandler: guard,
      schema: {
        ...requestSchemas({ params: templateIdParam, body: runRequestSchema }),
        operationId: 'createReportRun',
        summary: 'Run a report template',
        tags: ['reports'],
        response: runCreateResponses.response,
      },
      config: { responseSchemas: runCreateResponses.check },
    },
    (request, reply) => createRun(app, request, reply)
  );
  app.get(
    '/v1/reports/templates/:id/runs',
    {
      preHandler: guard,
      schema: {
        ...requestSchemas({ params: templateIdParam, query: runListQuery }),
        operationId: 'listReportRuns',
        summary: 'List template run history',
        tags: ['reports'],
        response: runListResponses.response,
      },
      config: { responseSchemas: runListResponses.check },
    },
    (request) => listRuns(app, request)
  );
  app.get(
    '/v1/reports/runs/:runId',
    {
      preHandler: guard,
      schema: {
        ...requestSchemas({ params: runIdParam }),
        operationId: 'getReportRun',
        summary: 'Read a stored report run',
        tags: ['reports'],
        response: runDetailResponses.response,
      },
      config: { responseSchemas: runDetailResponses.check },
    },
    (request) => getRun(app, request)
  );
  app.get(
    '/v1/reports/runs/:runId/export',
    {
      preHandler: guard,
      schema: {
        ...requestSchemas({ params: runIdParam, query: runExportQuery }),
        operationId: 'exportReportRun',
        summary: 'Export a stored report result',
        tags: ['reports'],
        response: {
          200: { type: 'string', format: 'binary' },
          410: { type: 'object', properties: { detail: { type: 'string' } } },
        },
      },
    },
    (request, reply) => exportRun(app, request, reply)
  );
}
