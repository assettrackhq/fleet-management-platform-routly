import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import {
  findOrganizationWithCounts,
  listOrganizationsPage,
} from '../../../services/organizations/store.js';
import { notFound } from '../../../utils/httpErrors.js';
import type { ListQuerystring, OrganizationParams } from './index.js';
import {
  listOrganizationsQuery,
  organizationIdParam,
  orgDetailResponses,
  orgListResponses,
} from './responses.js';
import { LIST_QUERY_AJV, ORGANIZATION_ID_AJV } from './schemas.js';

export async function organizationReadRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  /**
   * GET /v1/admin/organizations
   * List all organizations with pagination
   */
  fastify.get<{ Querystring: ListQuerystring }>(
    '/v1/admin/organizations',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ query: listOrganizationsQuery }),
        operationId: 'listOrganizations',
        summary: 'List organizations',
        description:
          'Returns a paginated list of all organizations with their partner and user, vehicle, driver and geofence counts. Requires SUPER_ADMIN role.',
        tags: ['admin', 'organizations'],
        response: orgListResponses.response,
        querystring: LIST_QUERY_AJV,
      },
      config: { responseSchemas: orgListResponses.check },
    },
    async (request: FastifyRequest<{ Querystring: ListQuerystring }>, reply: FastifyReply) => {
      const page = Math.max(1, parseInt(request.query.page || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt(request.query.limit || '20', 10)));
      const search = request.query.search;
      const isActive =
        request.query.isActive !== undefined ? request.query.isActive === 'true' : undefined;

      const { organizations, total } = await listOrganizationsPage(fastify, {
        search,
        isActive,
        page,
        limit,
      });

      return reply.send({
        data: organizations.map((org) => ({
          id: org.id,
          name: org.name,
          timezone: org.timezone,
          slug: org.slug,
          isActive: org.isActive,
          partnerId: org.partnerId,
          partner: org.partner,
          createdAt: org.createdAt,
          updatedAt: org.updatedAt,
          stats: {
            users: org._count.User,
            vehicles: org._count.Vehicle,
            drivers: org._count.Driver,
            geofences: org._count.Geofence,
          },
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    }
  );

  /**
   * GET /v1/admin/organizations/:id
   * Get organization details
   */
  fastify.get<{ Params: OrganizationParams }>(
    '/v1/admin/organizations/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: organizationIdParam }),
        operationId: 'getOrganization',
        summary: 'Get an organization',
        description:
          'Returns one organization with its partner and entity counts (users, vehicles, drivers, geofences, groups). Requires SUPER_ADMIN role.',
        tags: ['admin', 'organizations'],
        response: orgDetailResponses.response,
        params: ORGANIZATION_ID_AJV,
      },
      config: { responseSchemas: orgDetailResponses.check },
    },
    async (request: FastifyRequest<{ Params: OrganizationParams }>, reply: FastifyReply) => {
      const { id } = request.params;

      const organization = await findOrganizationWithCounts(fastify, id);

      if (!organization) {
        notFound('Organization not found');
      }

      return reply.send({
        id: organization.id,
        name: organization.name,
        timezone: organization.timezone,
        slug: organization.slug,
        isActive: organization.isActive,
        partnerId: organization.partnerId,
        partner: organization.partner,
        createdAt: organization.createdAt,
        updatedAt: organization.updatedAt,
        stats: {
          users: organization._count.User,
          vehicles: organization._count.Vehicle,
          drivers: organization._count.Driver,
          geofences: organization._count.Geofence,
          groups: organization._count.Group,
          geofenceGroups: organization._count.GeofenceGroup,
        },
      });
    }
  );
}
