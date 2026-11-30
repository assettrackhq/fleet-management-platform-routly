import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import {
  getFuelPricingSettings,
  resolveDefaultFuelPricing,
  setFuelPricingSettings,
} from '../../../services/settings.js';
import { fuelReadResponses, fuelSettingsSchema, fuelWriteResponses } from './schemas.js';

export function registerFuelSettingsRoutes(fastify: FastifyInstance) {
  const { requireAdmin } = fastify;

  /**
   * GET /v1/admin/settings/fuel
   * Get fuel pricing settings
   */
  fastify.get(
    '/v1/admin/settings/fuel',
    {
      preHandler: [requireAdmin],
      schema: {
        operationId: 'getFuelSettings',
        summary: 'Get fuel pricing settings',
        description:
          'Returns the fuel price per liter and currency, the defaults and whether the fleet overrides them. Requires ADMIN role or higher.',
        tags: ['admin', 'settings'],
        response: fuelReadResponses.response,
      },
      config: { responseSchemas: fuelReadResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const settings = await getFuelPricingSettings(fastify, organizationId);
      const defaults = resolveDefaultFuelPricing();

      return reply.send({
        ...settings,
        defaultPricePerLiter: defaults.pricePerLiter,
        defaultCurrency: defaults.currency,
        isCustom:
          settings.pricePerLiter !== defaults.pricePerLiter ||
          settings.currency !== defaults.currency,
      });
    }
  );

  /**
   * POST /v1/admin/settings/fuel
   * Update fuel pricing settings
   */
  fastify.post(
    '/v1/admin/settings/fuel',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: fuelSettingsSchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        body: {
          type: 'object',
          properties: {
            pricePerLiter: { type: 'number', minimum: 0 },
            currency: { type: 'string', minLength: 1, maxLength: 8 },
          },
          required: ['pricePerLiter', 'currency'],
        },
        operationId: 'updateFuelSettings',
        summary: 'Update fuel pricing settings',
        description:
          'Stores the fuel price per liter and currency for the fleet and writes an audit log entry. Requires ADMIN role or higher.',
        tags: ['admin', 'settings'],
        response: fuelWriteResponses.response,
      },
      config: { responseSchemas: fuelWriteResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = fuelSettingsSchema.parse(request.body);
      const previous = await getFuelPricingSettings(fastify, organizationId);
      const settings = await setFuelPricingSettings(
        fastify,
        { pricePerLiter: data.pricePerLiter, currency: data.currency },
        organizationId
      );

      auditLog(fastify, {
        action: AuditAction.SETTINGS_CHANGED,
        actor: buildAuditActor(request),
        target: { type: 'settings', id: 'fuel' },
        changes: {
          before: previous as unknown as Record<string, unknown>,
          after: settings as unknown as Record<string, unknown>,
        },
        result: 'success',
      });

      return reply.send({
        ...settings,
        message: 'Fuel settings updated',
      });
    }
  );
}
