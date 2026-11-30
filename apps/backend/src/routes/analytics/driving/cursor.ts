/**
 * The violation feed's cursor: opaque base64url of `beginISO|id`, newest-first.
 * The feed's ORDER BY is `(begin DESC, id DESC)`, so the pair is the position.
 */

export function encodeCursor(begin: Date, id: string): string {
  return Buffer.from(`${begin.toISOString()}|${id}`).toString('base64url');
}

export function decodeCursor(cursor: string): { begin: Date; id: string } | null {
  try {
    const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
    const begin = new Date(iso);
    if (!iso || !id || Number.isNaN(begin.getTime())) return null;
    return { begin, id };
  } catch {
    return null;
  }
}
