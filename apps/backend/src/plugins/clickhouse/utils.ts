import { withUtcZone } from '@routly/shared';

export function normalizeIdentList(idents: string[]): string[] {
  const trimmed = idents.map((ident) => ident.trim()).filter((ident) => ident.length > 0);
  return Array.from(new Set(trimmed));
}

export function formatDateTimeUtc(value: Date): string {
  // ClickHouse DateTime64(3) expects format: '2026-01-06 00:00:00.000' (no timezone)
  return value.toISOString().replace('T', ' ').slice(0, 23);
}

/**
 * The same conversion back, for a timestamp on its way out to a client.
 *
 * ClickHouse hands back `2026-08-26 12:31:00.000` — the right instant, with
 * nothing saying which zone it is in. Passed through as it is, `new Date()`
 * reads a string in that shape as *local* time, so every reader sees the
 * position drift by their own UTC offset: two hours out in Berlin, three in
 * Dar es Salaam, and exactly right in London, which is why this survived so
 * long. A position seconds old was reported as two hours stale.
 *
 * Anything already carrying a zone is left alone, so this is safe to apply to
 * a column whose type later changes.
 */
export const toIsoUtc = withUtcZone;
