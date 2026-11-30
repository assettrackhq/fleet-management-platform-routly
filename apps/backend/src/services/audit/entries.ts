import type { FastifyInstance } from 'fastify';
import { namesOfApiKeys } from '../apiKeys/store.js';
import { cursorOf, keysetPage } from '../keyset.js';
import { olderThan } from '../records/timelineCursor.js';

export interface AuditEntryFilter {
  action?: string;
  actorId?: string;
  apiKeyId?: string;
  result?: 'success' | 'failure';
  from?: string;
  to?: string;
  cursor?: string;
  limit: number;
}

/**
 * A keyset page of the organization's audit trail, newest first on (created_at, id),
 * with the API keys the rows name and no total count.
 *
 * Rows from before an organisation could be attributed carry a null
 * organization_id; they belong to the single tenant that existed then, so the
 * tenant reading includes them. `OR (org, null)` cannot be read in order from
 * one index, so each side is read in order from `(organization_id, created_at,
 * id)` and the two are merged here.
 */
export async function listAuditEntries(
  fastify: FastifyInstance,
  organizationId: string,
  query: AuditEntryFilter
) {
  const filter = {
    ...(query.action ? { action: query.action } : {}),
    ...(query.actorId ? { actorId: query.actorId } : {}),
    ...(query.apiKeyId ? { apiKeyId: query.apiKeyId } : {}),
    ...(query.result ? { result: query.result } : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          },
        }
      : {}),
  };
  const after = olderThan(cursorOf(query.cursor), '', 'createdAt');
  // `olderThan` bounds `createdAt` too, so the time filter and it share an AND.
  const readOwn = (owner: string | null) =>
    fastify.prisma.auditLog.findMany({
      where: { AND: [{ organizationId: owner }, filter, after] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    });

  const [own, unattributed] = await Promise.all([readOwn(organizationId), readOwn(null)]);
  const rows = [...own, ...unattributed]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1))
    .slice(0, query.limit + 1);
  const { data: entries, nextCursor } = keysetPage(rows, query.limit, (row) => row.createdAt);

  // Name the key behind each API_KEY row: an id alone tells the reader
  // nothing, and the key list is where they would go to revoke it.
  const keyIds = [...new Set(entries.flatMap((entry) => entry.apiKeyId ?? []))];
  const keys = keyIds.length ? await namesOfApiKeys(fastify, keyIds, organizationId) : [];
  const keyById = new Map(keys.map((key) => [key.id, key]));

  return { entries, nextCursor, keyById };
}
