import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { listPartnersWithCounts, loadPartnerBook } from '../../../services/partners/directory.js';
import { loadPartner } from '../../../services/partners/tree.js';
import { partnerDetailResponses, partnerListResponses } from './responses.js';
import { partnerIdParam } from './schemas.js';

/**
 * Partner reads. The list is flat with a `parentId` on every row — the console
 * builds the tree, because a nested response would have to pick a depth.
 */
export function registerPartnerTreeRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.get(
    '/v1/admin/partners',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        operationId: 'listPartners',
        summary: 'List partners',
        description:
          'Returns every partner as a flat list with parentId, token hint and counts of sub-dealers, channels, devices and organizations. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: partnerListResponses.response,
      },
      config: { responseSchemas: partnerListResponses.check },
    },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const { partners, allocatedByPartner } = await listPartnersWithCounts(fastify);

      return reply.send({
        data: partners.map((partner) => ({
          ...partner,
          credential: partner.credential,
          stats: {
            children: partner._count.children,
            channels: partner._count.channels,
            devices: partner._count.devices,
            allocated: allocatedByPartner.get(partner.id) ?? 0,
            organizations: partner._count.Organization,
          },
          _count: undefined,
        })),
      });
    }
  );

  fastify.get(
    '/v1/admin/partners/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam }),
        operationId: 'getPartner',
        summary: 'Get a partner',
        description:
          'Returns one partner with its sub-dealers, customer organizations across its subtree, device pool counts and the id of the partner holding the provider token. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: partnerDetailResponses.response,
      },
      config: { responseSchemas: partnerDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      const partner = await loadPartner(fastify, id);
      const { children, organizations, devices, free, holder } = await loadPartnerBook(fastify, id);

      return reply.send({
        ...partner,
        children,
        organizations: organizations.map((org) => ({
          id: org.id,
          name: org.name,
          slug: org.slug,
          isActive: org.isActive,
          // Named, so the allocate dialog can say which dealer a customer
          // belongs to when the list spans more than one.
          partner: org.partner,
          isOwn: org.partnerId === id,
          stats: { vehicles: org._count.Vehicle, users: org._count.User },
        })),
        // Null when nobody in the chain holds a token at all; this partner's own
        // id when it holds its own. Anything else means the pool is elsewhere.
        tokenHolder: holder,
        stats: { devices, free, allocated: devices - free },
      });
    }
  );
}
