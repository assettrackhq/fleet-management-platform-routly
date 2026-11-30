import type { WebhookStreamEnvelope } from '../../plugins/webhookBuffer/types.js';
import { decodeStreamEntries, type RawStreamEntry } from './decoderUtils.js';

/**
 * Narrow the loosely-typed `XINFO GROUPS <key>` reply for one group.
 *
 * RESP2 shape (what ioredis returns) is an array of flat key/value arrays:
 *   [ ['name', 'g', 'consumers', 1, 'pending', 0, 'entries-read', 5, 'lag', 2], ... ]
 *
 * `lag` is Redis >= 7.0 and is NULL when the group's cursor points at a trimmed
 * entry — i.e. exactly when the group has fallen so far behind that entries
 * were evicted. Returning `lag: null` makes the caller fall back to XLEN, which
 * is the conservative choice (it trips back-pressure).
 */
export function findGroupInfo(
  reply: unknown,
  groupName: string
): { lag: number | null; pending: number } | null {
  if (!Array.isArray(reply)) return null;

  for (const group of reply) {
    if (!Array.isArray(group)) continue;
    const fields = new Map<string, unknown>();
    for (let i = 0; i + 1 < group.length; i += 2) {
      fields.set(String(group[i]), group[i + 1]);
    }
    if (fields.get('name') !== groupName) continue;

    const rawLag = fields.get('lag');
    const rawPending = fields.get('pending');
    return {
      lag: typeof rawLag === 'number' && Number.isFinite(rawLag) ? rawLag : null,
      pending: typeof rawPending === 'number' && Number.isFinite(rawPending) ? rawPending : 0,
    };
  }

  return null;
}

/**
 * Narrow the loosely-typed XREADGROUP reply into decoded entries.
 *
 * Reply shape (or null on timeout):
 *   [ [streamKey, [ [entryId, [field, value, ...]], ... ] ], ... ]
 */
/**
 * Whether the key Redis named is the stream we asked about.
 *
 * It is not a string comparison. The client is created with
 * `keyPrefix: 'routly:'`, which ioredis applies on the way out and does not
 * strip on the way back, so a read of `webhook:messages` comes back describing
 * `routly:webhook:messages`. Comparing the two exactly throws every batch
 * away: `XREADGROUP` has already marked the entries delivered, so they sit in
 * the pending list for ever while the worker sees an empty read, logs nothing,
 * and acknowledges nothing. Telemetry stops arriving and the only visible
 * symptom is silence.
 *
 * Matching on the suffix keeps the check — a reply about some other stream is
 * still ignored — without the parser needing to know what the client prefixes.
 */
function isSameStream(replyKey: unknown, streamKey: string): boolean {
  if (typeof replyKey !== 'string') return false;
  return replyKey === streamKey || replyKey.endsWith(`:${streamKey}`);
}

export function parseReadGroupResult(
  result: unknown,
  streamKey: string
): Array<{ id: string; envelope: WebhookStreamEnvelope | null }> {
  if (!Array.isArray(result)) return [];

  for (const stream of result) {
    if (!Array.isArray(stream) || stream.length < 2) continue;
    const [key, entries] = stream as [string, unknown];
    if (!isSameStream(key, streamKey) || !Array.isArray(entries)) continue;
    return decodeStreamEntries(entries as RawStreamEntry[]);
  }

  return [];
}

/**
 * Narrow the XAUTOCLAIM reply into decoded entries.
 *
 * Reply shape: [cursor, [[entryId, [field, value, ...]], ...], ...].
 * Returns [] on any unexpected shape so a reclaim failure degrades to
 * "no redeliveries this cycle" instead of wedging the worker.
 */
export function parseAutoClaimResult(
  result: unknown
): Array<{ id: string; envelope: WebhookStreamEnvelope | null }> {
  if (!Array.isArray(result) || result.length < 2) return [];
  const entries = result[1];
  if (!Array.isArray(entries)) return [];
  return decodeStreamEntries(entries as RawStreamEntry[]);
}
