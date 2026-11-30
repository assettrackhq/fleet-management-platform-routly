import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { assertRecord, assertRecordOwnership } from '../../services/maintenance/access.js';
import {
  countAttachments,
  createAttachment,
  deleteAttachment,
  findAttachment,
} from '../../services/maintenance/attachmentStore.js';
import {
  extensionFor,
  localAttachmentStorage,
  removeStoredFiles,
  sniffMime,
  storageKeyFor,
} from '../../services/storage/index.js';
import { attachmentDisposition } from '../../utils/contentDisposition.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';
import { presentAttachment } from './present.js';
import { attachmentFileResponse, attachmentTooLarge, MAX_BYTES } from './responses.attachments.js';
import { attachmentUploadResponses } from './responses.js';
import { attachmentIdParam, recordIdParam } from './schemas.js';

/**
 * Receipts and work orders on a service record.
 *
 * Files land outside the public `/uploads` tree and leave it only through the
 * authorised stream below, after the same vehicle check the record itself
 * answers to. Ten files of ten megabytes each per record; the content check
 * reads signatures, because an extension is a promise the client makes.
 */
const MAX_FILES = 10;

export default async function maintenanceAttachmentRoutes(fastify: FastifyInstance) {
  const storage = localAttachmentStorage();

  fastify.post(
    '/v1/maintenance/records/:id/attachments',
    {
      schema: {
        ...requestSchemas({ params: recordIdParam }),
        operationId: 'uploadMaintenanceAttachments',
        summary: 'Attach files to a maintenance record',
        description:
          "Accepts a multipart/form-data upload of one or more files (receipts, work orders) and attaches them to a service record. PDF, JPEG, PNG, WebP or HEIC, recognised by content rather than extension; at most 10 MB each and 10 files per record. Answers 400 for no file, an unsupported type or a full record, 413 for a file over the limit. The record's author or a MANAGER may attach. Audited. Returns the stored attachments with status 201.",
        tags: ['maintenance'],
        consumes: ['multipart/form-data'],
        response: {
          ...attachmentUploadResponses.response,
          413: attachmentTooLarge,
        },
      },
      config: { responseSchemas: attachmentUploadResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = recordIdParam.parse(request.params);

      const record = await assertRecord(fastify, request, organizationId, id);
      await assertRecordOwnership(fastify, request, record);

      const existing = await countAttachments(fastify, id);
      const room = MAX_FILES - existing;
      if (room <= 0) badRequest(`A record holds at most ${MAX_FILES} files`);

      // The limits go to the parser, not only to the check after it: busboy
      // stops at `room` files (413) and at 10 MB per file (413) while the
      // bytes are still arriving, so an eleventh file or a 2 GB one is refused
      // before it is held in memory. Fields have no use here; a handful is
      // tolerated so a client that adds one is not refused for it.
      const parts = request.files({
        limits: { fileSize: MAX_BYTES, files: room, fields: 5, parts: room + 5 },
      });
      const files = [];
      for await (const part of parts) {
        if (part.type !== 'file') continue;
        // Counted before the buffer, not after it.
        if (files.length >= room) badRequest(`A record holds at most ${MAX_FILES} files`);
        const buffer = await part.toBuffer();
        const mimeType = sniffMime(buffer);
        if (!mimeType) badRequest(`Unsupported file type: ${part.filename}`);
        files.push({ fileName: part.filename, mimeType, buffer });
      }
      if (files.length === 0) badRequest('No files uploaded');

      const created = [];
      for (const file of files) {
        // The key precedes the row so two concurrent uploads never share the
        // unique placeholder; a failed write compensates by removing the row.
        const key = storageKeyFor(organizationId, randomUUID(), extensionFor(file.mimeType));
        const row = await createAttachment(fastify, {
          organizationId,
          recordId: id,
          fileName: file.fileName.slice(0, 255),
          mimeType: file.mimeType,
          sizeBytes: file.buffer.length,
          storageKey: key,
          createdById: request.userId ?? null,
        });
        try {
          await storage.put(key, file.buffer, file.mimeType);
        } catch (error) {
          await deleteAttachment(fastify, row.id);
          throw error;
        }
        created.push(row);
      }

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_RECORD_UPDATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-record', id, name: record.name },
        result: 'success',
      });

      return reply.status(201).send({ data: created.map(presentAttachment) });
    }
  );

  fastify.get(
    '/v1/maintenance/records/:id/attachments/:attachmentId',
    {
      schema: {
        ...requestSchemas({ params: attachmentIdParam }),
        operationId: 'downloadMaintenanceAttachment',
        summary: 'Download a maintenance record attachment',
        description:
          'Streams one attachment of a service record as a file download (Content-Disposition: attachment) in its stored media type: PDF, JPEG, PNG, WebP or HEIC. Anyone who can access the vehicle may download it. The response is binary, not JSON.',
        tags: ['maintenance'],
        // A file, documented as one; never runtime-checked (not JSON).
        response: attachmentFileResponse,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id, attachmentId } = attachmentIdParam.parse(request.params);

      await assertRecord(fastify, request, organizationId, id);
      const attachment = await findAttachment(fastify, organizationId, id, attachmentId);
      if (!attachment) notFound('Attachment not found');

      const stored = await storage.open(attachment.storageKey);
      if (!stored) notFound('Attachment file is gone');

      return reply
        .header('Content-Type', attachment.mimeType)
        .header('Content-Length', stored.sizeBytes)
        .header('X-Content-Type-Options', 'nosniff')
        .header('Content-Security-Policy', "default-src 'none'; sandbox")
        .header('Content-Disposition', attachmentDisposition(attachment.fileName))
        .send(stored.stream);
    }
  );

  fastify.delete(
    '/v1/maintenance/records/:id/attachments/:attachmentId',
    {
      schema: {
        ...requestSchemas({ params: attachmentIdParam }),
        operationId: 'deleteMaintenanceAttachment',
        summary: 'Delete a maintenance record attachment',
        description:
          "Permanently deletes one attachment and its file. The record's author or a MANAGER may delete it. Audited. Returns 204 with no content.",
        tags: ['maintenance'],
        response: { 204: { description: 'Attachment deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id, attachmentId } = attachmentIdParam.parse(request.params);

      const record = await assertRecord(fastify, request, organizationId, id);
      await assertRecordOwnership(fastify, request, record);

      const attachment = await findAttachment(fastify, organizationId, id, attachmentId);
      if (!attachment) notFound('Attachment not found');

      await deleteAttachment(fastify, attachmentId);
      // The row is the truth; a file that will not go is an orphan to log,
      // not a reason to answer 500 for a delete that happened.
      for (const failure of await removeStoredFiles(storage, [attachment.storageKey])) {
        request.log.warn({ err: failure.error, storageKey: failure.key }, 'Attachment file left');
      }

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_RECORD_UPDATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-record', id, name: record.name },
        result: 'success',
      });
      return reply.status(204).send();
    }
  );
}
