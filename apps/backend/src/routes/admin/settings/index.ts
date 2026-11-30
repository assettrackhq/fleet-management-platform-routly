import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import {
  DEFAULT_OFFLINE_THRESHOLD_MINUTES,
  getModuleToggles,
  getOfflineThresholdMinutes,
  OFFLINE_THRESHOLD_MINUTES_MAX,
  OFFLINE_THRESHOLD_MINUTES_MIN,
  resolveDefaultOfflineThresholdMinutes,
  setModuleToggles,
  setOfflineThresholdMinutes,
  TOGGLEABLE_MODULES,
} from '../../../services/settings.js';
import { registerFuelSettingsRoutes } from './fuel.js';
import {
  moduleSettingsResponses,
  modulesSettingsSchema,
  statusReadResponses,
  statusSettingsSchema,
  statusWriteResponses,
} from './schemas.js';

export default async function adminSettingsRoutes(fastify: FastifyInstance) {
  const { requireAdmin } = fastify;

  /**
   * GET /v1/admin/settings/modules
   *
   * Readable by anyone: the navigation has to know what to draw, and a module
   * being switched off is not a secret. Only the write is gated.
   */
  fastify.get(
    '/v1/admin/settings/modules',
    {
      schema: {
        operationId: 'getModuleSettings',
        summary: 'Get module toggles',
        description:
          'Returns the toggleable modules and which of them the fleet has enabled. Readable by any authenticated user so navigation can adapt.',
        tags: ['admin', 'settings'],
        response: moduleSettingsResponses.response,
      },
      config: { responseSchemas: moduleSettingsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const toggles = await getModuleToggles(fastify, requireOrganizationId(request));
      return reply.send({ modules: TOGGLEABLE_MODULES, enabled: toggles });
    }
  );

  fastify.post(
    '/v1/admin/settings/modules',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: modulesSettingsSchema }),
        operationId: 'updateModuleSettings',
        summary: 'Switch modules on or off',
        description:
          'Sets the enabled flag of the listed modules for the fleet; omitted modules stay unchanged. Returns the resulting toggles. Requires ADMIN role or higher.',
        tags: ['admin', 'settings'],
        response: moduleSettingsResponses.response,
      },
      config: { responseSchemas: moduleSettingsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const enabled = await setModuleToggles(
        fastify,
        modulesSettingsSchema.parse(request.body),
        organizationId
      );
      return reply.send({ modules: TOGGLEABLE_MODULES, enabled });
    }
  );

  /**
   * GET /v1/admin/settings/status
   * Get status settings (offline threshold)
   */
  fastify.get(
    '/v1/admin/settings/status',
    {
      preHandler: [requireAdmin],
      schema: {
        operationId: 'getStatusSettings',
        summary: 'Get offline threshold settings',
        description:
          'Returns the offline threshold in minutes, the default value and whether the fleet overrides it. Requires ADMIN role or higher.',
        tags: ['admin', 'settings'],
        response: statusReadResponses.response,
      },
      config: { responseSchemas: statusReadResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const offlineThresholdMinutes = await getOfflineThresholdMinutes(fastify, organizationId);
      const defaultMinutes =
        resolveDefaultOfflineThresholdMinutes() ?? DEFAULT_OFFLINE_THRESHOLD_MINUTES;

      return reply.send({
        offlineThresholdMinutes,
        defaultOfflineThresholdMinutes: defaultMinutes,
        isCustom: offlineThresholdMinutes !== defaultMinutes,
      });
    }
  );

  /**
   * POST /v1/admin/settings/status
   * Update status settings (offline threshold)
   */
  fastify.post(
    '/v1/admin/settings/status',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: statusSettingsSchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        body: {
          type: 'object',
          properties: {
            offlineThresholdMinutes: {
              type: 'number',
              minimum: OFFLINE_THRESHOLD_MINUTES_MIN,
              maximum: OFFLINE_THRESHOLD_MINUTES_MAX,
            },
          },
          required: ['offlineThresholdMinutes'],
        },
        operationId: 'updateStatusSettings',
        summary: 'Update offline threshold settings',
        description:
          'Stores the offline threshold in minutes for the fleet and writes an audit log entry. Requires ADMIN role or higher.',
        tags: ['admin', 'settings'],
        response: statusWriteResponses.response,
      },
      config: { responseSchemas: statusWriteResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = statusSettingsSchema.parse(request.body);
      const previous = await getOfflineThresholdMinutes(fastify, organizationId);
      const offlineThresholdMinutes = await setOfflineThresholdMinutes(
        fastify,
        data.offlineThresholdMinutes,
        organizationId
      );

      auditLog(fastify, {
        action: AuditAction.SETTINGS_CHANGED,
        actor: buildAuditActor(request),
        target: { type: 'settings', id: 'status' },
        changes: {
          before: { offlineThresholdMinutes: previous },
          after: { offlineThresholdMinutes },
        },
        result: 'success',
      });

      return reply.send({
        offlineThresholdMinutes,
        message: 'Status settings updated',
      });
    }
  );

  registerFuelSettingsRoutes(fastify);
}
