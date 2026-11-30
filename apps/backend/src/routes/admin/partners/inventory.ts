import { parseTelemetryTimestamp } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { listPartnerChannels, listPoolDevices } from '../../../services/partners/pool.js';
import { syncInventory } from '../../../services/partners/sync.js';
import { loadPartner } from '../../../services/partners/tree.js';
import {
  partnerChannelsResponses,
  partnerDevicesResponses,
  syncInventoryResponses,
} from './responses.js';
import { partnerIdParam, poolQuerySchema } from './schemas.js';

/**
 * What the partner's token can see: channels, and the pool of devices.
 *
 * The pool is the Flespi registry, not observed telemetry. A box that has been
 * registered and never connected is exactly the one an integrator is about to
 * hand to a customer, and the old unclaimed-device view in `fleetHealth` could
 * not show it because it was derived from messages that had arrived.
 */
export function registerPartnerInventoryRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.get(
    '/v1/admin/partners/:id/channels',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam }),
        operationId: 'listPartnerChannels',
        summary: 'List partner provider channels',
        description:
          'Returns the provider channels synced for the partner. Run the sync first to refresh them. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: partnerChannelsResponses.response,
      },
      config: { responseSchemas: partnerChannelsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      await loadPartner(fastify, id);

      const channels = await listPartnerChannels(fastify, id);

      return reply.send({
        data: channels.map(({ _count, ...channel }) => ({
          ...channel,
          devices: _count.devices,
        })),
      });
    }
  );

  fastify.post(
    '/v1/admin/partners/:id/sync',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam }),
        operationId: 'syncPartnerInventory',
        summary: 'Sync partner devices from provider',
        description:
          'Pulls channels and devices from the provider with the partner token and refreshes the pool; free devices that vanished are dropped, allocations are never touched. Writes an audit log entry. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: syncInventoryResponses.response,
      },
      config: { responseSchemas: syncInventoryResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      const partner = await loadPartner(fastify, id);

      const result = await syncInventory(fastify, id);

      auditLog(fastify, {
        action: AuditAction.PARTNER_INVENTORY_SYNCED,
        actor: buildAuditActor(request),
        target: { type: 'partner', id, name: partner.name },
        changes: { after: { ...result } },
        result: 'success',
      });

      return reply.send(result);
    }
  );

  fastify.get(
    '/v1/admin/partners/:id/devices',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam, query: poolQuerySchema }),
        operationId: 'listPartnerDevices',
        summary: 'List partner device pool',
        description:
          'Returns the partner device pool, filterable by free or allocated state, search text and organization. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: partnerDevicesResponses.response,
      },
      config: { responseSchemas: partnerDevicesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      const query = poolQuerySchema.parse(request.query);
      await loadPartner(fastify, id);

      const devices = await listPoolDevices(fastify, id, query);

      const lastSeen = await lastSeenByIdent(
        fastify,
        devices.flatMap((device) => device.ident ?? [])
      );

      return reply.send({
        data: devices.map((device) => ({
          ...device,
          lastSeenAt: device.ident ? (lastSeen.get(device.ident) ?? null) : null,
        })),
      });
    }
  );
}

/**
 * When each device last reported, so the pool can tell a live box from a boxed
 * one. Best-effort on purpose: the pool is a Postgres fact and must still list
 * when ClickHouse is down.
 */
async function lastSeenByIdent(
  fastify: FastifyInstance,
  idents: string[]
): Promise<Map<string, string>> {
  if (idents.length === 0 || !fastify.telemetry) return new Map();

  try {
    const positions = await fastify.telemetry.getLatestPositionsByIdentBulk(idents);
    return new Map(
      [...positions].flatMap(([ident, row]) => {
        const seenAt = parseTelemetryTimestamp(row.timestamp);
        return seenAt ? [[ident, seenAt.toISOString()] as [string, string]] : [];
      })
    );
  } catch (error) {
    fastify.log.warn({ err: error }, 'Could not read last-seen times for the device pool');
    return new Map();
  }
}
