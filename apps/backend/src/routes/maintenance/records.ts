import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { assertPlanOfVehicle, assertVehicle } from '../../services/maintenance/access.js';
import { readingsFor } from '../../services/maintenance/index.js';
import { createRecord, listRecordPage } from '../../services/maintenance/journal.js';
import { getFuelPricingSettings } from '../../services/settings.js';
import { HOUR, KM } from './plans.helpers.js';
import { presentRecord } from './present.js';
import { buildRecordWhere } from './records.helpers.js';
import { costFor, itemRows } from './records.items.js';
import { recordSort, recordSortPresent } from './records.sort.js';
import { recordCreateResponses, recordListResponses } from './responses.js';
import { recordQuery } from './schemas.journal.js';
import { recordBody } from './schemas.records.js';

/**
 * What was done to a vehicle, and when.
 *
 * The log a resale, a warranty claim or an audit asks for. Most rows arrive
 * through completing a plan; this is for the rest — the puncture, the tow, the
 * repair nobody scheduled.
 *
 * Writing is open to anyone who can see the vehicle: the person by the
 * truck is often a driver with a phone. Managers may touch anything they can
 * see; a USER only their own rows. Plans stay managerial — recording work and
 * scheduling it are different authorities — so a record that names a plan,
 * and with it moves the plan's origin, is a manager's write like completing
 * one. Corrections and deletions live in `records.edit.ts`.
 */
export default async function maintenanceRecordRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/maintenance/records',
    {
      schema: {
        ...requestSchemas({ query: recordQuery }),
        operationId: 'listMaintenanceRecords',
        summary: 'List maintenance records',
        description:
          'Returns the service history (the maintenance journal) ordered by `sort` (performedAt, service, odometer, engineHours, performer or cost) and `dir`, newest work first by default, with the parts, labour and attachment list of each record. Filter by vehicle, plan, vendor and date range. Read in pages of `limit` (default 50, max 200): the response has `data` and `nextCursor`, null on the last page; pass `nextCursor` back as `cursor` with the same filters and `sort`/`dir` for the next page. Page 50 costs what page 1 does and nothing counts the list. A sort on odometer, engineHours, performer or cost lists only the records that have a value. Limited to vehicles the caller may access.',
        tags: ['maintenance'],
        response: recordListResponses.response,
      },
      config: { responseSchemas: recordListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = recordQuery.parse(request.query);

      const scoped = await buildRecordWhere(fastify, request, organizationId, query);
      if ('empty' in scoped) return reply.send({ data: [], nextCursor: null });

      const order = recordSort(query.sort, query.dir);
      const { data, nextCursor } = await listRecordPage(fastify, scoped.where, order, {
        limit: query.limit,
        cursor: query.cursor,
        extra: recordSortPresent(order),
      });

      return reply.send({ data: data.map(presentRecord), nextCursor });
    }
  );

  fastify.post(
    '/v1/maintenance/records',
    {
      schema: {
        ...requestSchemas({ body: recordBody }),
        operationId: 'createMaintenanceRecord',
        summary: 'Log maintenance work',
        description:
          "Adds a service record, with optional parts and labour, for a vehicle the caller may access; any role may log work. Odometer and engine hours default to the vehicle's current readings, currency to the organization's. Naming a planId services that plan (its interval restarts from this record) and requires MANAGER role or above, like completeMaintenancePlan. Audited. Returns the record with status 201.",
        tags: ['maintenance'],
        response: recordCreateResponses.response,
      },
      config: { responseSchemas: recordCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const body = recordBody.parse(request.body);
      await assertVehicle(fastify, request, organizationId, body.vehicleId);
      if (body.planId) {
        // The same authority as /plans/:id/complete, which this would
        // otherwise be a way around; and a plan of this vehicle, in this
        // organisation — not any id the caller can spell.
        await fastify.requireManager(request, reply);
        await assertPlanOfVehicle(fastify, organizationId, body.planId, body.vehicleId);
      }

      // Readings default to the vehicle's own, so a record logged the same day
      // still says what the truck had on it — and say nothing, rather than
      // zero, for a vehicle that has never reported one.
      const readings = await readingsFor(fastify, [body.vehicleId]);
      const current = readings.get(body.vehicleId);
      const odometer = current?.hasOdometer ? current.odometerMeters : null;
      const engine = current?.hasEngineSeconds ? current.engineSeconds : null;
      const pricing = await getFuelPricingSettings(fastify, organizationId);
      const cost = costFor(body, false) ?? null;

      const record = await createRecord(fastify, {
        organizationId,
        vehicleId: body.vehicleId,
        planId: body.planId ?? null,
        name: body.name,
        performedAt: body.performedAt,
        odometerMeters: body.odometerKm == null ? odometer : body.odometerKm * KM,
        engineSeconds: body.engineHours == null ? engine : body.engineHours * HOUR,
        cost,
        currency: body.currency ?? pricing.currency,
        vendor: body.vendor ?? null,
        notes: body.notes ?? null,
        location: body.location ?? null,
        createdById: request.userId ?? null,
        items: { create: itemRows(body.items).map((item) => ({ ...item, organizationId })) },
      });

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_RECORD_CREATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-record', id: record.id, name: record.name },
        result: 'success',
      });

      return reply.status(201).send(presentRecord(record));
    }
  );
}
