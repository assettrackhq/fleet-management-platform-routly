import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import {
  createOrganization,
  findOrganizationById,
  findOrganizationBySlug,
  partnerExists,
  updateOrganization,
} from '../../../services/organizations/store.js';
import { badRequest, conflict, notFound } from '../../../utils/httpErrors.js';
import type { OrganizationParams } from './index.js';
import {
  createOrganizationSchema,
  organizationIdParam,
  orgCreateResponses,
  orgUpdateResponses,
  updateOrganizationSchema,
} from './responses.js';
import { CREATE_BODY_AJV, ORGANIZATION_ID_AJV, UPDATE_BODY_AJV } from './schemas.js';

export async function organizationWriteRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  /**
   * POST /v1/admin/organizations
   * Create a new organization
   */
  fastify.post(
    '/v1/admin/organizations',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ body: createOrganizationSchema }),
        body: CREATE_BODY_AJV,
        operationId: 'createOrganization',
        summary: 'Create an organization',
        description:
          'Creates an organization with a unique slug, optionally linked to a partner. Fails with 409 if the slug is taken and 400 if the partner does not exist. Requires SUPER_ADMIN role.',
        tags: ['admin', 'organizations'],
        response: orgCreateResponses.response,
      },
      config: { responseSchemas: orgCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const data = createOrganizationSchema.parse(request.body);

      // Check if slug is unique
      const existing = await findOrganizationBySlug(fastify, data.slug);

      if (existing) {
        conflict('Organization with this slug already exists');
      }

      if (data.partnerId) await assertPartnerExists(fastify, data.partnerId);

      const organization = await createOrganization(fastify, {
        name: data.name,
        timezone: data.timezone,
        slug: data.slug,
        isActive: data.isActive,
        partnerId: data.partnerId ?? null,
      });

      return reply.status(201).send({
        id: organization.id,
        name: organization.name,
        timezone: organization.timezone,
        slug: organization.slug,
        isActive: organization.isActive,
        partnerId: organization.partnerId,
        partner: organization.partner,
        createdAt: organization.createdAt,
        updatedAt: organization.updatedAt,
      });
    }
  );

  /**
   * PATCH /v1/admin/organizations/:id
   * Update an organization
   */
  fastify.patch<{ Params: OrganizationParams }>(
    '/v1/admin/organizations/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: organizationIdParam, body: updateOrganizationSchema }),
        body: UPDATE_BODY_AJV,
        operationId: 'updateOrganization',
        summary: 'Update an organization',
        description:
          'Changes the name, slug, active flag or partner of an organization; omitted fields stay unchanged. Fails with 409 if the new slug is taken. Requires SUPER_ADMIN role.',
        tags: ['admin', 'organizations'],
        response: orgUpdateResponses.response,
        params: ORGANIZATION_ID_AJV,
      },
      config: { responseSchemas: orgUpdateResponses.check },
    },
    async (request: FastifyRequest<{ Params: OrganizationParams }>, reply: FastifyReply) => {
      const { id } = request.params;
      const data = updateOrganizationSchema.parse(request.body);

      // Check if organization exists
      const existing = await findOrganizationById(fastify, id);
      if (!existing) {
        notFound('Organization not found');
      }

      // If slug is being changed, check uniqueness
      if (data.slug && data.slug !== existing.slug) {
        const slugExists = await findOrganizationBySlug(fastify, data.slug);
        if (slugExists) {
          conflict('Organization with this slug already exists');
        }
      }

      if (data.partnerId) await assertPartnerExists(fastify, data.partnerId);

      const organization = await updateOrganization(fastify, id, data);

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
      });
    }
  );
}

/** A dangling partner id would leave the organisation impossible to allocate into. */
async function assertPartnerExists(fastify: FastifyInstance, partnerId: string): Promise<void> {
  if (!(await partnerExists(fastify, partnerId))) badRequest('Partner not found');
}
