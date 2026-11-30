import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  createCard,
  deleteCard,
  findCard,
  loadBoard,
  saveLayout,
  updateCard,
} from '../../services/kpi/board.js';
import { notFound } from '../../utils/httpErrors.js';
import { boardResponses, cardCreateResponses, cardUpdateResponses } from './responses.js';
import { cardBody, cardUpdate, idParam, layoutBody } from './schemas.js';

/**
 * The dashboard board, kept where the fleet can share it.
 *
 * The card definition is organisation-scoped and the arrangement is personal,
 * so the two live apart: moving a card on your screen must not move it on
 * everyone else's, and adding a card has to add it for everyone or the board is
 * not a shared artefact at all.
 *
 * `config` is stored as opaque JSON on purpose. The builder owns that shape and
 * gains fields regularly; validating it here would mean a schema change every
 * time somebody adds a visualisation, and the card is rendered by the same code
 * that wrote it.
 */
export default async function kpiCardRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  /**
   * Reading the board is for anyone in the organisation; changing which cards
   * are on it is for a manager, the same as every other piece of organisation
   * configuration (`alert-rules`, the fleet routers).
   *
   * Not `requireManagerForWrites` on the whole router, which is what the fleet
   * routers use: `PUT /v1/kpi-cards/layout` is a write, and it is deliberately
   * open to everyone. It saves where the cards sit on YOUR screen, in your own
   * preferences row. Gating it would make a plain user unable to arrange a
   * board they are allowed to look at.
   */

  fastify.get(
    '/v1/kpi-cards',
    {
      schema: {
        operationId: 'getKpiBoard',
        summary: 'Get the KPI dashboard board',
        description:
          "Returns the organization's KPI cards ordered by position, plus the calling user's personal layout (null if never arranged). Open to any user in the organization.",
        tags: ['kpi'],
        response: boardResponses.response,
      },
      config: { responseSchemas: boardResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);

      const { cards, layout } = await loadBoard(fastify, organizationId, request.userId);

      return reply.send({ data: cards, layout });
    }
  );

  fastify.post(
    '/v1/kpi-cards',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ body: cardBody }),
        operationId: 'createKpiCard',
        summary: 'Add a KPI card to the board',
        description:
          'Adds a card to the shared dashboard board, visible to everyone in the organization. Requires MANAGER role or above. Returns the card with status 201.',
        tags: ['kpi'],
        response: cardCreateResponses.response,
      },
      config: { responseSchemas: cardCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = cardBody.parse(request.body);

      const card = await createCard(fastify, organizationId, data);
      return reply.status(201).send(card);
    }
  );

  fastify.patch(
    '/v1/kpi-cards/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ body: cardUpdate }),
        operationId: 'updateKpiCard',
        summary: 'Update a KPI card',
        description:
          'Partially updates a shared KPI card (title, config, position, active flag); omitted fields are unchanged. Affects every user. Requires MANAGER role or above.',
        tags: ['kpi'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', description: 'KPI card ID.' } },
          required: ['id'],
        },
        response: cardUpdateResponses.response,
      },
      config: { responseSchemas: cardUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = idParam.parse(request.params);
      const data = cardUpdate.parse(request.body);

      const existing = await findCard(fastify, organizationId, id);
      if (!existing) notFound('Card not found');

      const card = await updateCard(fastify, id, data);
      return reply.send(card);
    }
  );

  fastify.delete(
    '/v1/kpi-cards/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        operationId: 'deleteKpiCard',
        summary: 'Remove a KPI card',
        description:
          'Permanently removes a card from the shared board for everyone in the organization. Requires MANAGER role or above. Returns 204 with no content.',
        tags: ['kpi'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', description: 'KPI card ID.' } },
          required: ['id'],
        },
        response: { 204: { description: 'Card removed, no content' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = idParam.parse(request.params);

      const existing = await findCard(fastify, organizationId, id);
      if (!existing) notFound('Card not found');

      await deleteCard(fastify, id);
      return reply.status(204).send();
    }
  );

  fastify.put(
    '/v1/kpi-cards/layout',
    {
      schema: {
        ...requestSchemas({ body: layoutBody }),
        operationId: 'saveKpiLayout',
        summary: "Save the caller's board layout",
        description:
          "Saves how the cards are arranged on the calling user's own board; other users are unaffected. Open to any user in the organization, no manager role needed. Send layout null to reset. Returns 204 with no content.",
        tags: ['kpi'],
        response: { 204: { description: 'Layout saved, no content' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      requireOrganizationId(request);
      const { layout } = layoutBody.parse(request.body);
      const userId = request.userId;
      if (!userId) return reply.status(204).send();

      await saveLayout(fastify, userId, layout);

      return reply.status(204).send();
    }
  );
}
