import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { isAdminOrAbove, requireOrganizationId } from '../../plugins/tenant.js';
import {
  createRecordNote,
  findLiveRecordNote,
  listRecordNotes,
  resolveNoteAuthor,
  softDeleteRecordNote,
  updateRecordNoteBody,
} from '../../services/records/notes.js';
import { resolveRecordTarget } from '../../services/records/resolveTarget.js';
import { forbidden, notFound } from '../../utils/httpErrors.js';
import {
  noteBodySchema,
  noteIdParam,
  noteResponses,
  notesResponses,
  recordTypeParam,
} from './schemas.js';

/**
 * Notes pinned to a record.
 *
 * Anyone with record access may read and write. Editing or removing someone
 * else's note is the admin's call.
 */
export default async function noteRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.get(
    '/v1/records/:type/:id/notes',
    {
      schema: {
        ...requestSchemas({ params: recordTypeParam }),
        operationId: 'listRecordNotes',
        summary: "List a record's notes",
        description:
          'Returns the non-deleted notes pinned to a trip, activity, event, fuel event, maintenance record, vehicle or driver, oldest first. Responds 404 when the record is unknown or outside the caller\u2019s organisation.',
        tags: ['records'],
        params: {
          type: 'object',
          properties: { type: { type: 'string' }, id: { type: 'string' } },
          required: ['type', 'id'],
        },
        response: notesResponses.response,
      },
      config: { responseSchemas: notesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { type, id } = recordTypeParam.parse(request.params);
      await resolveRecordTarget(fastify.prisma, organizationId, type, id, request);

      const notes = await listRecordNotes(fastify.prisma, organizationId, type, id);
      return reply.send({ data: notes });
    }
  );

  fastify.post(
    '/v1/records/:type/:id/notes',
    {
      schema: {
        ...requestSchemas({ params: recordTypeParam }),
        ...requestSchemas({ body: noteBodySchema }),
        operationId: 'createRecordNote',
        summary: 'Pin a note to a record',
        description:
          'Pins a markdown note (1-5000 characters) to a trip, activity, event, fuel event, maintenance record, vehicle or driver. Responds 404 when the record is unknown or outside the caller\u2019s organisation.',
        tags: ['records'],
        params: {
          type: 'object',
          properties: { type: { type: 'string' }, id: { type: 'string' } },
          required: ['type', 'id'],
        },
        response: noteResponses.response,
      },
      config: { responseSchemas: noteResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { type, id } = recordTypeParam.parse(request.params);
      const { body } = noteBodySchema.parse(request.body);
      await resolveRecordTarget(fastify.prisma, organizationId, type, id, request);
      const author = await resolveNoteAuthor(fastify.prisma, request);

      const note = await createRecordNote(fastify.prisma, {
        organizationId,
        type,
        id,
        author,
        body,
      });
      return reply.code(201).send(note);
    }
  );

  fastify.patch(
    '/v1/records/:type/:id/notes/:noteId',
    {
      schema: {
        ...requestSchemas({ params: recordTypeParam.merge(noteIdParam) }),
        ...requestSchemas({ body: noteBodySchema }),
        operationId: 'updateRecordNote',
        summary: "Edit a record's note",
        description:
          'Replaces the body of your own note; editing someone else\u2019s takes an admin. Responds 404 when the record or the note is unknown or outside the caller\u2019s organisation.',
        tags: ['records'],
        params: {
          type: 'object',
          properties: {
            type: { type: 'string' },
            id: { type: 'string' },
            noteId: { type: 'string' },
          },
          required: ['type', 'id', 'noteId'],
        },
        response: noteResponses.response,
      },
      config: { responseSchemas: noteResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { type, id, noteId } = recordTypeParam.merge(noteIdParam).parse(request.params);
      const { body } = noteBodySchema.parse(request.body);
      await resolveRecordTarget(fastify.prisma, organizationId, type, id, request);

      const note = await findLiveRecordNote(fastify.prisma, organizationId, type, id, noteId);
      if (!note) notFound('Note not found');

      const author = await resolveNoteAuthor(fastify.prisma, request);
      if (note.authorId !== author.id && !isAdminOrAbove(request)) {
        forbidden('Only the author or an admin may edit this note');
      }

      const updated = await updateRecordNoteBody(fastify.prisma, note.id, body);
      return reply.send(updated);
    }
  );

  fastify.delete(
    '/v1/records/:type/:id/notes/:noteId',
    {
      schema: {
        ...requestSchemas({ params: recordTypeParam.merge(noteIdParam) }),
        operationId: 'deleteRecordNote',
        summary: "Remove a record's note",
        description:
          'Soft-deletes your own note; removing someone else\u2019s takes an admin. Responds 404 when the record or the note is unknown or outside the caller\u2019s organisation.',
        tags: ['records'],
        params: {
          type: 'object',
          properties: {
            type: { type: 'string' },
            id: { type: 'string' },
            noteId: { type: 'string' },
          },
          required: ['type', 'id', 'noteId'],
        },
        response: { 204: { description: 'Note removed' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { type, id, noteId } = recordTypeParam.merge(noteIdParam).parse(request.params);
      await resolveRecordTarget(fastify.prisma, organizationId, type, id, request);

      const note = await findLiveRecordNote(fastify.prisma, organizationId, type, id, noteId);
      if (!note) notFound('Note not found');

      const author = await resolveNoteAuthor(fastify.prisma, request);
      if (note.authorId !== author.id && !isAdminOrAbove(request)) {
        forbidden('Only the author or an admin may remove this note');
      }

      await softDeleteRecordNote(fastify.prisma, note.id);
      return reply.code(204).send();
    }
  );
}
