import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  assertPlanOfVehicle,
  assertRecord,
  assertRecordOwnership,
} from '../../services/maintenance/access.js';
import {
  deleteRecordRows,
  hasItems,
  recordsInOrganization,
  updateRecord,
} from '../../services/maintenance/journal.js';
import { localAttachmentStorage, removeStoredFiles } from '../../services/storage/index.js';
import { notFound } from '../../utils/httpErrors.js';
import { presentRecord } from './present.js';
import { movesOrigin } from './records.helpers.js';
import { costFor } from './records.items.js';
import { recordPatchData } from './records.patchData.js';
import { recordPatchResponses } from './responses.js';
import { recordIdParam } from './schemas.js';
import { bulkDeleteBody, bulkDeleteResponse, recordPatchBody } from './schemas.records.js';

/**
 * Correcting and removing journal rows.
 *
 * Who may: the row's author or a manager (`assertRecordOwnership`), and a
 * manager alone when the write reaches a plan's origin (`movesOrigin`). Every
 * write that touches a linked row recomputes the origin of each plan involved
 * in the same transaction.
 */
export default async function maintenanceRecordEditRoutes(fastify: FastifyInstance) {
  const storage = localAttachmentStorage();

  /** Deletes the rows, then — after the commit — the files the cascade left on disk. */
  async function deleteRecords(
    request: FastifyRequest,
    ids: string[],
    planIds: Array<string | null>
  ) {
    const left = await removeStoredFiles(storage, await deleteRecordRows(fastify, ids, planIds));
    for (const failure of left) {
      request.log.warn({ err: failure.error, storageKey: failure.key }, 'Attachment file left');
    }
  }

  fastify.patch(
    '/v1/maintenance/records/:id',
    {
      schema: {
        ...requestSchemas({ params: recordIdParam, body: recordPatchBody }),
        operationId: 'updateMaintenanceRecord',
        summary: 'Correct a maintenance record',
        description:
          "Partially updates a service record; items, when given, replace all parts and labour. The record's author or a MANAGER may edit it. Relinking it to another plan, or changing the date or a reading of a record linked to a plan, moves that plan and requires MANAGER role or above. Audited. Returns the updated record.",
        tags: ['maintenance'],
        response: recordPatchResponses.response,
      },
      config: { responseSchemas: recordPatchResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = recordIdParam.parse(request.params);
      const body = recordPatchBody.parse(request.body);

      const existing = await assertRecord(fastify, request, organizationId, id);
      await assertRecordOwnership(fastify, request, existing);
      if (movesOrigin(existing, body)) await fastify.requireManager(request, reply);
      if (body.planId && body.planId !== existing.planId) {
        await assertPlanOfVehicle(fastify, organizationId, body.planId, existing.vehicleId);
      }

      const cost = costFor(body, await hasItems(fastify, id));

      const updated = await updateRecord(
        fastify,
        id,
        existing.planId,
        recordPatchData(body, cost, organizationId, request.userId ?? null),
        Boolean(body.items)
      );

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_RECORD_UPDATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-record', id, name: updated.name },
        result: 'success',
      });

      return reply.send(presentRecord(updated));
    }
  );

  fastify.post(
    '/v1/maintenance/records/bulk-delete',
    {
      schema: {
        ...requestSchemas({ body: bulkDeleteBody }),
        operationId: 'bulkDeleteMaintenanceRecords',
        summary: 'Delete maintenance records in bulk',
        description:
          'Permanently deletes up to 200 service records with their parts, labour and attachments, all or none: 404 if any is missing or on a vehicle the caller cannot access, 403 if the caller may not delete any one of them. Only the author or a MANAGER may delete a record; any record linked to a plan requires MANAGER role or above, and its plan rolls back to the remaining records. Audited. Returns the number deleted.',
        tags: ['maintenance'],
        response: bulkDeleteResponse,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      // An id sent twice is one row to delete, not a row that "was not found"
      // the second time round.
      const ids = [...new Set(bulkDeleteBody.parse(request.body).ids)];

      const rows = await recordsInOrganization(fastify, organizationId, ids);
      if (rows.length !== ids.length) notFound('Some service records were not found');

      // All or nothing: a bulk delete that silently skips the rows it may not
      // touch would teach the client that deletion worked when it did not.
      for (const row of rows) {
        if (!(await canAccessVehicle(fastify, request, row.vehicleId))) {
          notFound('Some service records were not found');
        }
        await assertRecordOwnership(fastify, request, row);
      }
      if (rows.some((row) => row.planId !== null)) await fastify.requireManager(request, reply);

      await deleteRecords(
        request,
        ids,
        rows.map((row) => row.planId)
      );

      for (const row of rows) {
        auditLog(fastify, {
          action: AuditAction.MAINTENANCE_RECORD_DELETED,
          actor: { ...buildAuditActor(request), organizationId },
          target: { type: 'maintenance-record', id: row.id },
          result: 'success',
        });
      }

      return reply.send({ deleted: rows.length });
    }
  );

  fastify.delete(
    '/v1/maintenance/records/:id',
    {
      schema: {
        ...requestSchemas({ params: recordIdParam }),
        operationId: 'deleteMaintenanceRecord',
        summary: 'Delete a maintenance record',
        description:
          'Permanently deletes a service record with its parts, labour and attachments. Only the author or a MANAGER may delete it; a record linked to a plan requires MANAGER role or above, and the plan rolls back to its remaining records. Audited. Returns 204 with no content.',
        tags: ['maintenance'],
        response: { 204: { description: 'Service record deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = recordIdParam.parse(request.params);

      const existing = await assertRecord(fastify, request, organizationId, id);
      await assertRecordOwnership(fastify, request, existing);
      // Un-logging a plan's service rolls the plan back: un-completing it.
      if (existing.planId) await fastify.requireManager(request, reply);

      await deleteRecords(request, [id], [existing.planId]);

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_RECORD_DELETED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-record', id, name: existing.name },
        result: 'success',
      });
      return reply.status(204).send();
    }
  );
}
