import type { PrismaClient } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { dbTargetType, type RecordType } from './targets.js';

/**
 * Who writes the note, as the row wants them.
 *
 * `userId` stays the person who issued the credential, so a note written
 * through an API key still belongs to its author, not to the key.
 */
export async function resolveNoteAuthor(
  prisma: PrismaClient,
  request: FastifyRequest
): Promise<{ id: string; name: string }> {
  const id = request.userId ?? request.user?.sub ?? 'unknown';
  if (id === 'unknown') return { id, name: 'Unknown' };
  const user = await prisma.user.findUnique({
    where: { id },
    select: { name: true, email: true },
  });
  return { id, name: user?.name ?? user?.email ?? 'Unknown' };
}

export function listRecordNotes(
  prisma: PrismaClient,
  organizationId: string,
  type: RecordType,
  id: string
) {
  return prisma.recordNote.findMany({
    where: { organizationId, targetType: dbTargetType(type), targetId: id, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
}

export function createRecordNote(
  prisma: PrismaClient,
  data: {
    organizationId: string;
    type: RecordType;
    id: string;
    author: { id: string; name: string };
    body: string;
  }
) {
  return prisma.recordNote.create({
    data: {
      organizationId: data.organizationId,
      targetType: dbTargetType(data.type),
      targetId: data.id,
      authorId: data.author.id,
      authorName: data.author.name,
      body: data.body,
    },
  });
}

export function findLiveRecordNote(
  prisma: PrismaClient,
  organizationId: string,
  type: RecordType,
  id: string,
  noteId: string
) {
  return prisma.recordNote.findFirst({
    where: {
      id: noteId,
      organizationId,
      targetType: dbTargetType(type),
      targetId: id,
      deletedAt: null,
    },
  });
}

export function updateRecordNoteBody(prisma: PrismaClient, noteId: string, body: string) {
  return prisma.recordNote.update({ where: { id: noteId }, data: { body } });
}

export function softDeleteRecordNote(prisma: PrismaClient, noteId: string) {
  return prisma.recordNote.update({ where: { id: noteId }, data: { deletedAt: new Date() } });
}
