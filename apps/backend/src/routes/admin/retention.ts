import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';
import { getUsage, isPruningEnabled, prune } from '../../services/retention.js';

/**
 * What is kept and for how long.
 *
 * Telemetry expires from ClickHouse after seven days and nothing in Postgres
 * ever expires at all, which is a fact a customer is entitled to know and the
 * product never stated anywhere.
 */

/** Matches `TTL toDateTime(timestamp) + INTERVAL 7 DAY` in deploy/docker/clickhouse/migrations/0001_baseline.sql (the dev TTL). */
const TELEMETRY_TTL_DAYS = 7;

const tableUsageSchema = z.looseObject({
  table: z.string(),
  rows: z.number(),
  /** Null while the table is empty. */
  oldest: isoDateTime().nullable(),
  /** Null means kept for ever. */
  days: z.number().nullable(),
  reason: z.string(),
  expired: z.number(),
});

const retentionGetResponses = responseSchemas({
  200: z.looseObject({
    telemetry: z.looseObject({
      store: z.string(),
      days: z.number(),
      reason: z.string(),
    }),
    tables: z.array(tableUsageSchema),
    pruningEnabled: z.boolean(),
    expiredTotal: z.number(),
  }),
});

const pruneResultSchema = z.looseObject({ table: z.string(), deleted: z.number() });

const retentionPruneResponses = responseSchemas({
  200: z.looseObject({ results: z.array(pruneResultSchema), deleted: z.number() }),
  409: z.looseObject({ error: z.string(), detail: z.string() }),
});

export default async function adminRetentionRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.get(
    '/v1/admin/retention',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        operationId: 'getRetention',
        summary: 'Get data retention status',
        description:
          'Returns how long telemetry and each Postgres table are kept, row counts, how many rows are past their window, and whether pruning is enabled. Requires SUPER_ADMIN role.',
        tags: ['admin', 'retention'],
        response: retentionGetResponses.response,
      },
      config: { responseSchemas: retentionGetResponses.check },
    },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const tables = await getUsage(fastify);
      return reply.send({
        telemetry: {
          store: 'clickhouse',
          days: TELEMETRY_TTL_DAYS,
          reason: 'Raw points. Trips, events and scores are derived before they expire.',
        },
        tables,
        pruningEnabled: isPruningEnabled(),
        expiredTotal: tables.reduce((sum, table) => sum + table.expired, 0),
      });
    }
  );

  /**
   * Run the prune now.
   *
   * Deliberately a request rather than a schedule: nothing in this product
   * should start deleting a customer's history because someone deployed. Even
   * here it refuses unless `RETENTION_ENABLED` is set, so switching it on is a
   * decision taken twice — once in configuration, once by pressing the button.
   */
  fastify.post(
    '/v1/admin/retention/prune',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        operationId: 'pruneRetention',
        summary: 'Delete rows past retention',
        description:
          'Permanently deletes rows older than their retention window and returns the count per table. Answers 409 unless RETENTION_ENABLED is set on the server. Audited. Requires SUPER_ADMIN role.',
        tags: ['admin', 'retention'],
        response: retentionPruneResponses.response,
      },
      config: { responseSchemas: retentionPruneResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!isPruningEnabled()) {
        return reply.status(409).send({
          error: 'Pruning is off',
          detail: 'Set RETENTION_ENABLED=true on the server to allow it.',
        });
      }

      const results = await prune(fastify);
      const deleted = results.reduce((sum, result) => sum + result.deleted, 0);

      auditLog(fastify, {
        action: AuditAction.DATA_EXPORTED,
        actor: buildAuditActor(request),
        target: { type: 'retention', id: 'prune' },
        changes: { after: { results } },
        reason: `pruned ${deleted} rows`,
        result: 'success',
      });

      return reply.send({ results, deleted });
    }
  );
}
