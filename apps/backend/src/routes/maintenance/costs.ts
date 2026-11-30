import { fromCents, per1000km, splitCents, toCents } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { recordsForCosts } from '../../services/maintenance/journal.js';
import { tripDistanceByVehicle } from '../../services/maintenance/tripDistance.js';
import { buildRecordWhere } from './records.helpers.js';
import { costsResponses } from './responses.js';
import { costsQuery } from './schemas.js';

/**
 * What the fleet spent: totals per vehicle and period, parts/labour
 * split from the positions, and cost per thousand kilometres against the
 * trip distance driven in the same window. Money stays per currency —
 * converting is a separate task, and mixing would lie.
 *
 * The per-1000 km figure divides by *driven* kilometres, not by odometer
 * delta: a truck that sat still all month spent little per kilometre only
 * in the meaningless sense.
 */

interface CostBucket {
  records: number;
  /** Cents, so a month of invoices adds up exactly. */
  costTotal: number;
  costParts: number;
  costLabour: number;
}

export default async function maintenanceCostsRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/maintenance/costs',
    {
      schema: {
        ...requestSchemas({ query: costsQuery }),
        operationId: 'getMaintenanceCosts',
        summary: 'Get maintenance spend',
        description:
          'Maintenance spend in a period per vehicle and currency (amounts are never converted): record count, total, the parts and labour split from the positions, kilometres driven by trips in the same period and the cost per 1000 km. Any role; scoped to the vehicles the caller may access.',
        tags: ['maintenance'],
        response: costsResponses.response,
      },
      config: { responseSchemas: costsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = costsQuery.parse(request.query);

      const scoped = await buildRecordWhere(fastify, request, organizationId, {
        vehicleId: query.vehicleId,
        from: query.from,
        to: query.to,
      });
      const records = 'empty' in scoped ? [] : await recordsForCosts(fastify, scoped.where);

      const vehicleIds = [...new Set(records.map((row) => row.vehicleId))];
      const distanceKm = await tripDistanceByVehicle(
        fastify,
        organizationId,
        vehicleIds,
        new Date(query.from),
        new Date(query.to)
      );

      const byKey = new Map<
        string,
        CostBucket & {
          vehicleId: string;
          name: string | null;
          currency: string;
          distanceKm: number;
        }
      >();
      for (const row of records) {
        // Totals keep one currency per row: a mixed-currency fleet answers in
        // as many rows. Summing euros into dollars would be a lie.
        const key = `${row.vehicleId}|${row.currency}`;
        const bucket = byKey.get(key) ?? {
          vehicleId: row.vehicleId,
          name: row.Vehicle?.name ?? row.Vehicle?.plateNumber ?? null,
          currency: row.currency,
          distanceKm: 0,
          records: 0,
          costTotal: 0,
          costParts: 0,
          costLabour: 0,
        };
        bucket.records += 1;
        bucket.costTotal += toCents(row.cost);
        const split = splitCents(row.items);
        bucket.costParts += split.parts;
        bucket.costLabour += split.labour;
        byKey.set(key, bucket);
      }

      const rows = [...byKey.values()].map((bucket) => {
        const driven = distanceKm.get(bucket.vehicleId) ?? 0;
        return {
          ...bucket,
          distanceKm: driven,
          per1000km: per1000km(bucket.costTotal, driven),
          costTotal: fromCents(bucket.costTotal),
          costParts: fromCents(bucket.costParts),
          costLabour: fromCents(bucket.costLabour),
        };
      });
      rows.sort((a, b) => b.costTotal - a.costTotal);

      return reply.send({
        rows,
        filters: {
          from: query.from,
          to: query.to,
          ...(query.vehicleId ? { vehicleIds: [query.vehicleId] } : {}),
        },
      });
    }
  );
}
