import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { listAlertSettings } from './alerts.js';
import { deleteProfile, getResolvedProfile, listProfiles, upsertProfile } from './handlers.js';
import { registerInheritanceRoute } from './inheritance.js';
import {
  alertSettingsResponses,
  deleteProfileResponses,
  profileListResponses,
  resolvedProfileResponses,
  upsertProfileResponses,
} from './responses.js';
import { kindQuery, upsertProfileSchema } from './schemas.js';

/**
 * Analysis profiles: what a fleet has changed about how its telemetry is read.
 *
 * Reading is open to anyone who can see the fleet — an operator should be able
 * to find out why a vehicle's trips look the way they do. Writing is admin
 * only, because these numbers decide what every report and every driver score
 * in the organisation means.
 */
export default async function analysisProfileRoutes(fastify: FastifyInstance) {
  const { requireAdmin } = fastify;

  fastify.get(
    '/v1/analysis-profiles',
    {
      schema: {
        ...requestSchemas({ query: kindQuery }),
        operationId: 'listAnalysisProfiles',
        summary: 'List analysis profiles of one kind',
        description:
          'Returns, for one kind, the built-in defaults, the organization-wide effective configuration and every override row (organization, group and vehicle scope); group-scope rows only for groups the caller may access (granted groups and their descendants) and vehicle-scope rows only for vehicles the caller may access. Read-only; any authenticated user in the organization may call it.',
        tags: ['analysis-profiles'],
        response: profileListResponses.response,
      },
      config: { responseSchemas: profileListResponses.check },
    },
    (request) => listProfiles(fastify, request)
  );

  fastify.get(
    '/v1/analysis-profiles/resolved/:vehicleId',
    {
      schema: {
        ...requestSchemas({ query: kindQuery }),
        operationId: 'getResolvedAnalysisProfile',
        summary: 'Get the profile in effect for a vehicle',
        description:
          'Returns the final configuration for one vehicle after layering defaults, organization, group and vehicle overrides, plus the IDs of the layers applied. isDefault is true when no override applies. Any role with access to the vehicle; 404 otherwise.',
        tags: ['analysis-profiles'],
        params: {
          type: 'object',
          required: ['vehicleId'],
          properties: { vehicleId: { type: 'string', description: 'Vehicle ID.' } },
        },
        response: resolvedProfileResponses.response,
      },
      config: { responseSchemas: resolvedProfileResponses.check },
    },
    (request) => getResolvedProfile(fastify, request)
  );

  registerInheritanceRoute(fastify);

  fastify.get(
    '/v1/alert-settings',
    {
      schema: {
        operationId: 'listAlertSettings',
        summary: 'List alert types with effective settings',
        description:
          "Returns every active alert type with its default and effective settings (trigger thresholds, penalty points, enabled flag) for this organization, and whether it has been customised. Change a setting with upsertAnalysisProfile using kind 'alerts'.",
        tags: ['analysis-profiles'],
        response: alertSettingsResponses.response,
      },
      config: { responseSchemas: alertSettingsResponses.check },
    },
    (request) => listAlertSettings(fastify, request)
  );

  fastify.put(
    '/v1/analysis-profiles',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: upsertProfileSchema }),
        operationId: 'upsertAnalysisProfile',
        summary: 'Create or replace a profile override',
        description:
          "Creates or replaces the single override of one kind at organization, group or vehicle scope; the config is validated against the kind's schema and each replacement increments the profile version. Changes how trips, scores and alerts are computed from then on. Requires ADMIN role.",
        tags: ['analysis-profiles'],
        response: upsertProfileResponses.response,
      },
      config: { responseSchemas: upsertProfileResponses.check },
    },
    (request) => upsertProfile(fastify, request)
  );

  fastify.delete(
    '/v1/analysis-profiles/:id',
    {
      preHandler: [requireAdmin],
      schema: {
        operationId: 'deleteAnalysisProfile',
        summary: 'Delete a profile override',
        description:
          'Permanently removes an override so that scope inherits from the layer above again. System defaults cannot be deleted (400). Requires ADMIN role.',
        tags: ['analysis-profiles'],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', description: 'Analysis profile override ID.' } },
        },
        response: deleteProfileResponses.response,
      },
      config: { responseSchemas: deleteProfileResponses.check },
    },
    (request) => deleteProfile(fastify, request)
  );
}
