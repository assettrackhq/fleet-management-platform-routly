/**
 * The list a full page walks with previous/next.
 *
 * A full page opened from a table inherits no list: routes carry one record,
 * not the hundred around it. So row links carry the list's own query — its
 * filters and order, without the paging — as `?list=`, and the full page asks
 * the server where the record sits in that list (`/v1/<entity>/:id/neighbours`).
 * That works past the loaded page, in a window opened with `noopener`, and
 * from a link pasted into chat, because nothing lives in this tab's storage.
 *
 * Keys are sorted so one filter set always writes one URL.
 */

/** Paging and per-row extras: they change what a page carries, not the list. */
const NOT_THE_LIST = new Set(['page', 'limit', 'withDrivingScore']);

/** The `?list=` value for a list request's params. */
export function recordListQuery(params: Record<string, unknown>): string {
  const query = new URLSearchParams();
  for (const key of Object.keys(params).sort()) {
    if (NOT_THE_LIST.has(key)) continue;
    const value = params[key];
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length > 0) query.set(key, value.join(','));
      continue;
    }
    query.set(key, String(value));
  }
  return query.toString();
}
