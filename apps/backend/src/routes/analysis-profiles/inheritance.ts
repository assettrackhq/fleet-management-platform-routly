import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { requestSchemas } from '../../lib/openapi/request.js';
import { responseSchemas } from '../../lib/openapi/response.js';
import { canAccessGroup, canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  explainProfile,
  type InheritanceTarget,
} from '../../services/analysis-config/inheritance.js';
import {
  findGroupInOrganization,
  findVehicleInOrganization,
} from '../../services/analysis-config/store.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';
import { kindQuery } from './schemas.js';

/**
 * Each value of a profile with the rung that set it (#115), for the forms that
 * edit one rung: the organisation's settings, a group's, a unit's.
 */

const inheritanceQuery = kindQuery.extend({
  groupId: z
    .string()
    .min(1)
    .optional()
    .describe('Explain for this group; omit for the organization.'),
  vehicleId: z
    .string()
    .min(1)
    .optional()
    .describe('Explain for this vehicle; omit for the organization.'),
});

const sourceSchema = z.looseObject({
  scope: z.enum(['SYSTEM', 'ORGANIZATION', 'GROUP', 'VEHICLE']),
  groupId: z.string().optional(),
  groupName: z.string().optional(),
});

const inheritanceSchema = z.looseObject({
  kind: z.string(),
  scope: z.enum(['ORGANIZATION', 'GROUP', 'VEHICLE']),
  config: z.record(z.string(), z.unknown()),
  inherited: z.record(z.string(), z.unknown()),
  sources: z.record(z.string(), sourceSchema),
  inheritedSources: z.record(z.string(), sourceSchema),
  own: z
    .looseObject({ id: z.string(), config: z.record(z.string(), z.unknown()), version: z.number() })
    .nullable(),
});

const inheritanceResponses = responseSchemas({ 200: inheritanceSchema });

async function explain(fastify: FastifyInstance, request: FastifyRequest) {
  const organizationId = requireOrganizationId(request);
  const { kind, groupId, vehicleId } = inheritanceQuery.parse(request.query);
  if (groupId && vehicleId) badRequest('Pass groupId or vehicleId, not both');

  let target: InheritanceTarget = { scope: 'ORGANIZATION', organizationId };
  if (groupId) {
    const group = await findGroupInOrganization(fastify, organizationId, groupId);
    if (!group || !(await canAccessGroup(fastify, request, group.id))) {
      notFound('Group not found');
    }
    target = { scope: 'GROUP', organizationId, groupId };
  }
  if (vehicleId) {
    const vehicle = await findVehicleInOrganization(fastify, organizationId, vehicleId);
    if (!vehicle || !(await canAccessVehicle(fastify, request, vehicle.id))) {
      notFound('Vehicle not found');
    }
    target = { scope: 'VEHICLE', organizationId, vehicleId };
  }

  return { kind, scope: target.scope, ...(await explainProfile(fastify.prisma, kind, target)) };
}

export function registerInheritanceRoute(fastify: FastifyInstance) {
  fastify.get(
    '/v1/analysis-profiles/inheritance',
    {
      schema: {
        ...requestSchemas({ query: inheritanceQuery }),
        operationId: 'getAnalysisProfileInheritance',
        summary: 'Explain where each profile value comes from',
        description:
          "For the organization, one group (groupId) or one vehicle (vehicleId): the profile in effect there (config), what it would be without its own override (inherited), and for every top-level field the level that set it — SYSTEM, ORGANIZATION, GROUP (with the group's id and name, the target's own or an ancestor) or VEHICLE. own is the target's stored override or null. For a vehicle, config and inherited are what its calculation runs on: an unpowered unit's fuel module is off and its trips are never detected by ignition. Read-only; any role with access to the target; 404 otherwise.",
        tags: ['analysis-profiles'],
        response: inheritanceResponses.response,
      },
      config: { responseSchemas: inheritanceResponses.check },
    },
    (request) => explain(fastify, request)
  );
}
