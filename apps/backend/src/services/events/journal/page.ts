import type { PrismaClient } from '@prisma/client';
import { badRequest } from '../../../utils/httpErrors.js';
import { cursorOf, keysetPage } from '../../keyset.js';
import type { JournalQuery, JournalScope } from './filter.js';
import { type JournalRawRow, journalPageSql } from './sql.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One keyset page, newest first; a cursor that is not a row's position is a 400. */
export async function fetchJournalPage(
  prisma: PrismaClient,
  scope: JournalScope,
  query: JournalQuery
) {
  const position = cursorOf(query.cursor);
  if (position && !UUID.test(position.id)) badRequest('Invalid cursor');
  const rows = await prisma.$queryRaw<JournalRawRow[]>(journalPageSql(scope, query, position));
  return keysetPage(rows, query.limit, (row) => row.begin);
}

/** Live note counts for activity and event targets, by target id. */
export async function countNotesByTarget(
  prisma: PrismaClient,
  organizationId: string,
  targetIds: string[]
) {
  const notes = new Map<string, number>();
  if (targetIds.length === 0) return notes;
  const groups = await prisma.recordNote.groupBy({
    by: ['targetId'],
    where: {
      organizationId,
      deletedAt: null,
      targetType: { in: ['ACTIVITY', 'EVENT'] },
      targetId: { in: targetIds },
    },
    _count: { _all: true },
  });
  for (const group of groups) notes.set(group.targetId, group._count._all);
  return notes;
}
