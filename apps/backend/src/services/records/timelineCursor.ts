/** The last item a page returned; the next page holds only items older than it. */
export interface TimelineCursor {
  at: string;
  id: string;
}

export function encodeCursor(item: TimelineCursor): string {
  return Buffer.from(JSON.stringify({ at: item.at, id: item.id }), 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string | undefined): TimelineCursor | null {
  if (!cursor) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (parsed && typeof parsed === 'object') {
      const { at, id } = parsed as { at?: unknown; id?: unknown };
      if (typeof at === 'string' && typeof id === 'string' && !Number.isNaN(Date.parse(at))) {
        return { at: new Date(at).toISOString(), id };
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** Newest first; ties on `at` break on `id`, descending. */
export function compareItems(a: TimelineCursor, b: TimelineCursor): number {
  if (a.at !== b.at) return a.at < b.at ? 1 : -1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? 1 : -1;
}

export function isOlder(item: TimelineCursor, cursor: TimelineCursor | null): boolean {
  return !cursor || compareItems(item, cursor) > 0;
}

/**
 * Prisma `where` for rows whose item (`${prefix}${row.id}` at `row[field]`)
 * sorts after the cursor. Items of another source tie with the cursor only on
 * `at`, so the id comparison collapses to all-or-nothing by prefix.
 */
export function olderThan<F extends string>(
  cursor: TimelineCursor | null,
  prefix: string,
  field: F
) {
  if (!cursor) return {};
  const at = new Date(cursor.at);
  const earlier = { [field]: { lt: at } } as Record<F, { lt: Date }>;
  const sameAt = { [field]: at } as Record<F, Date>;
  // The `lte` bound is redundant for correctness but lets the planner start the
  // index scan at the cursor instead of re-reading everything the OR skips.
  const bound = { [field]: { lte: at } } as Record<F, { lte: Date }>;
  if (cursor.id.startsWith(prefix)) {
    return { ...bound, OR: [earlier, { ...sameAt, id: { lt: cursor.id.slice(prefix.length) } }] };
  }
  return { ...bound, OR: prefix < cursor.id ? [earlier, sameAt] : [earlier] };
}
