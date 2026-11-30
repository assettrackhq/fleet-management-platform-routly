import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import {
  templateCreateResponses,
  templateDetailResponses,
  templateListResponses,
  templateUpdateResponses,
} from './responses.js';
import {
  createTemplate,
  deleteTemplate,
  duplicateTemplate,
  getTemplate,
  listTemplates,
  updateTemplate,
} from './templateHandlers.js';
import { createTemplateSchema, templateIdParam, updateTemplateSchema } from './templateSchemas.js';

/**
 * Report template routes
 */
export async function registerTemplateRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/reports/templates
   * List all report templates
   */
  fastify.get(
    '/v1/reports/templates',
    {
      schema: {
        operationId: 'listReportTemplates',
        summary: 'List report templates',
        description:
          "Returns the organization's report templates plus global built-in ones, defaults first, then by name. Optionally filter by report type. Not paginated.",
        tags: ['reports'],
        querystring: {
          type: 'object',
          properties: {
            reportType: {
              type: 'string',
              enum: ['OBJECTS', 'EVENTS', 'DRIVING_SCORE', 'VIOLATIONS', 'MAINTENANCE'],
              description: 'Only return templates of this report type.',
            },
          },
        },
        response: templateListResponses.response,
      },
      config: { responseSchemas: templateListResponses.check },
    },
    (request, reply) => listTemplates(fastify, request, reply)
  );

  /**
   * GET /v1/reports/templates/:id
   * Get template by ID
   */
  fastify.get(
    '/v1/reports/templates/:id',
    {
      schema: {
        operationId: 'getReportTemplate',
        summary: 'Get a report template',
        description:
          "Returns one report template by ID. Works for the organization's own templates and for global built-in ones; returns 404 otherwise.",
        tags: ['reports'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', description: 'Report template ID.' } },
          required: ['id'],
        },
        response: templateDetailResponses.response,
      },
      config: { responseSchemas: templateDetailResponses.check },
    },
    (request, reply) => getTemplate(fastify, request, reply)
  );

  /**
   * POST /v1/reports/templates
   * Create a new report template
   */
  fastify.post(
    '/v1/reports/templates',
    {
      schema: {
        ...requestSchemas({ body: createTemplateSchema }),
        operationId: 'createReportTemplate',
        summary: 'Create a report template',
        description:
          'Creates a reusable report configuration (type, grouping, columns) for the organization. The caller owns the template. Returns the created template with status 201.',
        tags: ['reports'],
        response: templateCreateResponses.response,
      },
      config: { responseSchemas: templateCreateResponses.check },
    },
    (request, reply) => createTemplate(fastify, request, reply)
  );

  /**
   * PATCH /v1/reports/templates/:id
   * Update a report template
   */
  fastify.patch(
    '/v1/reports/templates/:id',
    {
      schema: {
        ...requestSchemas({ body: updateTemplateSchema }),
        operationId: 'updateReportTemplate',
        summary: 'Update a report template',
        description:
          'Only the owner, managers or admins may update an organization template. Changing recipients or schedule also requires ownership or unrestricted vehicle access. System templates are read-only; omitted fields are unchanged.',
        tags: ['reports'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', description: 'Report template ID.' } },
          required: ['id'],
        },
        response: templateUpdateResponses.response,
      },
      config: { responseSchemas: templateUpdateResponses.check },
    },
    (request, reply) => updateTemplate(fastify, request, reply)
  );

  /**
   * DELETE /v1/reports/templates/:id
   * Delete a report template
   */
  fastify.delete(
    '/v1/reports/templates/:id',
    {
      schema: {
        operationId: 'deleteReportTemplate',
        summary: 'Delete a report template',
        description:
          'Only the owner, managers or admins may permanently delete an organization template. System templates are read-only. Scheduled delivery stops. Returns 204 with no content.',
        tags: ['reports'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', description: 'Report template ID.' } },
          required: ['id'],
        },
        response: { 204: { description: 'Template deleted, no content' } },
      },
    },
    (request, reply) => deleteTemplate(fastify, request, reply)
  );
  fastify.post(
    '/v1/reports/templates/:id/duplicate',
    {
      schema: {
        ...requestSchemas({ params: templateIdParam }),
        operationId: 'duplicateReportTemplate',
        summary: 'Duplicate a report template',
        description:
          'Copies an accessible template into the caller organisation, owned by the caller. Delivery and run history are reset.',
        tags: ['reports'],
        response: templateCreateResponses.response,
      },
      config: { responseSchemas: templateCreateResponses.check },
    },
    (request, reply) => duplicateTemplate(fastify, request, reply)
  );
}
