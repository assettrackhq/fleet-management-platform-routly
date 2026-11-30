import type { PrismaClient } from '@prisma/client';
import { auditTargetType, dbTargetType, type RecordType } from './targets.js';
import { olderThan, type TimelineCursor } from './timelineCursor.js';
import type { TimelineItem } from './timelineItem.js';

/** One page of a single source: rows strictly after `cursor`, newest first. */
export interface SourcePage {
  organizationId: string;
  type: RecordType;
  id: string;
  cursor: TimelineCursor | null;
  take: number;
}

function fieldChanges(
  changes: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  } | null
): Record<string, { from: unknown; to: unknown }> {
  if (!changes) return {};
  const keys = new Set([...Object.keys(changes.before ?? {}), ...Object.keys(changes.after ?? {})]);
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const key of keys) {
    out[key] = { from: changes.before?.[key] ?? null, to: changes.after?.[key] ?? null };
  }
  return out;
}

export async function changeItems(prisma: PrismaClient, page: SourcePage): Promise<TimelineItem[]> {
  const { organizationId, type, id, cursor, take } = page;
  const rows = await prisma.auditLog.findMany({
    where: {
      organizationId,
      targetType: auditTargetType(type),
      targetId: id,
      ...olderThan(cursor, 'change:', 'createdAt'),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take,
  });

  // The actor's name comes from the user record, not off the audit row:
  // `actorEmail` is redacted on write, and a cuid names nobody.
  const actorIds = [...new Set(rows.map((row) => row.actorId).filter((id): id is string => !!id))];
  const actors = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds }, organizationId },
        select: { id: true, name: true },
      })
    : [];
  const actorNames = new Map(actors.map((actor) => [actor.id, actor.name]));

  return rows.map((row) => {
    const changes = row.changes as {
      before?: Record<string, unknown>;
      after?: Record<string, unknown>;
    } | null;
    const fields = fieldChanges(changes);
    const names = Object.keys(fields);
    const actorName = (row.actorId ? actorNames.get(row.actorId) : null) ?? null;
    const name = actorName ?? 'Someone';
    return {
      id: `change:${row.id}`,
      kind: 'change' as const,
      at: row.createdAt.toISOString(),
      actor: { type: row.actorType, name: actorName },
      summary: names.length > 0 ? `${name} updated ${names.join(', ')}` : `${name} · ${row.action}`,
      ...(names.length > 0 ? { changes: fields } : {}),
    };
  });
}

export async function noteItems(prisma: PrismaClient, page: SourcePage): Promise<TimelineItem[]> {
  const { organizationId, type, id, cursor, take } = page;
  const rows = await prisma.recordNote.findMany({
    where: {
      organizationId,
      targetType: dbTargetType(type),
      targetId: id,
      deletedAt: null,
      ...olderThan(cursor, 'note:', 'createdAt'),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take,
  });
  return rows.map((row) => ({
    id: `note:${row.id}`,
    kind: 'note' as const,
    at: row.createdAt.toISOString(),
    actor: { type: row.authorId === 'system' ? 'SYSTEM' : 'USER', name: row.authorName },
    summary: row.body,
    noteId: row.id,
  }));
}
