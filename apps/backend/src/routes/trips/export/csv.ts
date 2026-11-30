import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import {
  expandGroupDescendants,
  resolveVehicleScope,
  toVehicleIdFilter,
} from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { getBrandingSettings } from '../../../services/branding.js';
import { buildCsv } from '../../../services/export/csv.js';
import { exportSimplePdf } from '../../../services/pdf/table.js';
import { findTripsForExport } from '../../../services/trips/export.js';
import { TRIP_LIST_SORTS, tripOrderBy } from '../listSort.js';
import { pickTripExportColumns, tripExportRow } from './columns.js';
import { intersectAll } from './filters.js';
import { exportQuerySchema } from './schemas.js';

/**
 * CSV export route
 */
export async function csvExportRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/trips/export - Export trips to CSV
   */
  fastify.get(
    '/v1/trips/export',
    {
      schema: {
        ...requestSchemas({ query: exportQuerySchema }),
        operationId: 'exportTrips',
        summary: 'Export trips as CSV or PDF',
        description:
          'Downloads trips that started between `from` and `to` as a CSV file (text/csv, the default) or a PDF table (`format=pdf`, application/pdf). `columns` picks and orders the columns by the keys of the logbook table (default: date, vehicle, plate, addresses, distance (km), duration (minutes), type, category, expenses, mileage rate, reimbursement); `sort` and `dir` order the rows as the trip list does. The list filters narrow it — vehicles, types, driver, group with sub-groups, minimum distance — or `tripIds` exports exactly a selection. Capped at 10,000 trips, oldest first unless sorted otherwise. Users restricted to some vehicles only get those vehicles.',
        tags: ['trips'],
        querystring: {
          type: 'object',
          required: ['from', 'to'],
          properties: {
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            vehicleId: { type: 'string' },
            vehicleIds: { type: 'string', description: 'Comma-separated vehicle IDs' },
            tripType: { type: 'string' },
            tripTypes: { type: 'string', description: 'Comma-separated trip types' },
            driverId: { type: 'string' },
            groupId: { type: 'string' },
            minDistance: { type: 'number' },
            tripIds: { type: 'string', description: 'Comma-separated trip IDs, up to 1000' },
            format: { type: 'string', default: 'csv' },
            columns: { type: 'string', description: 'Comma-separated column keys, in order' },
            sort: { type: 'string', enum: [...TRIP_LIST_SORTS] },
            dir: { type: 'string', enum: ['asc', 'desc'] },
          },
        },
        response: { 200: { description: 'Trips exported as CSV or PDF' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = exportQuerySchema.parse(request.query);
      const {
        from,
        to,
        vehicleId,
        vehicleIds,
        tripType,
        tripTypes,
        driverId,
        groupId,
        minDistance,
        tripIds,
        format,
        columns: columnKeys,
        sort,
        dir,
      } = query;
      const organizationId = requireOrganizationId(request);

      const where: Prisma.ActivityWhereInput = {
        begin: { gte: from, lte: to },
        // SECURITY: Always filter by organization to prevent cross-tenant access
        Vehicle: { organizationId },
      };

      const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));

      if (tripIds && tripIds.length > 0) {
        // An explicit selection wins over the row filters; the list page
        // exports checked rows this way rather than re-describing them as
        // filters. The window and the caller's grants still apply, as two
        // separate conditions: trip ids and vehicle ids are different
        // dimensions, and intersecting them as one pool would answer with
        // an empty file for every vehicle-scoped caller.
        where.id = { in: tripIds };
        if (accessibleIds !== null) where.vehicleId = { in: accessibleIds };
      } else {
        // Every vehicle-narrowing input ANDs: the explicit ids, the group
        // subtree and the caller's grants. None can widen another.
        const pools: string[][] = [];
        if (accessibleIds !== null) pools.push(accessibleIds);

        const wanted =
          vehicleIds && vehicleIds.length > 0 ? vehicleIds : vehicleId ? [vehicleId] : null;
        if (wanted) pools.push(wanted);
        if (pools.length > 0) where.vehicleId = { in: intersectAll(pools) };

        if (groupId) {
          where.Vehicle = {
            organizationId,
            groupId: { in: await expandGroupDescendants(fastify, organizationId, [groupId]) },
          };
        }

        const wantedTypes =
          tripTypes && tripTypes.length > 0 ? tripTypes : tripType ? [tripType] : null;
        if (wantedTypes) where.tripDetail = { tripType: { in: wantedTypes } };

        if (driverId) where.driverId = driverId;
        if (minDistance !== undefined) where.distanceM = { gte: minDistance * 1000 };
      }

      const trips = await findTripsForExport(fastify.prisma, where, tripOrderBy(sort, dir));

      const columns = pickTripExportColumns(columnKeys);
      const header = columns.map(({ key, label }) => ({ key, label }));
      const rows = trips.map((trip) => tripExportRow(trip, columns));

      if (format === 'pdf') {
        const branding = await getBrandingSettings(fastify, organizationId);
        const buffer = await exportSimplePdf({
          title: 'Trips',
          subtitle: `${from.toISOString().split('T')[0]} - ${to.toISOString().split('T')[0]}`,
          columns: header,
          rows,
          branding,
        });
        reply.header('Content-Type', 'application/pdf');
        reply.header(
          'Content-Disposition',
          `attachment; filename="trips_${from.toISOString().split('T')[0]}_${to.toISOString().split('T')[0]}.pdf"`
        );
        return reply.send(buffer);
      }

      const csv = buildCsv(rows, header, {
        delimiter: ',',
        // Cells are already strings; wrap in quotes WITHOUT doubling, and emit
        // the header labels unquoted.
        escapeCell: (value) => `"${String(value)}"`,
        escapeHeader: (label) => label,
      });

      reply.header('Content-Type', 'text/csv');
      reply.header(
        'Content-Disposition',
        `attachment; filename="trips_${from.toISOString().split('T')[0]}_${to.toISOString().split('T')[0]}.csv"`
      );
      return reply.send(csv);
    }
  );
}
