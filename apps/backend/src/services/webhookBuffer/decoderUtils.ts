import type {
  WebhookStreamEntry,
  WebhookStreamEnvelope,
} from '../../plugins/webhookBuffer/types.js';

/**
 * Field name used inside the Redis Stream entry to carry the JSON-serialized
 * envelope. Redis Streams store a flat field/value list per entry; we keep a
 * single field for simplicity and forward-compatibility.
 */
const ENVELOPE_FIELD = 'payload';

/**
 * Serialize an envelope into the flat [field, value, ...] argument list XADD
 * expects. The envelope is JSON-encoded under a single field.
 */
export function serializeEnvelope(envelope: WebhookStreamEnvelope): [string, string] {
  return [ENVELOPE_FIELD, JSON.stringify(envelope)];
}

/**
 * Deserialize a stream entry's flat field list back into an envelope.
 * Returns null when the payload field is missing or unparsable, so a single
 * poison entry can be skipped/acked rather than wedging the worker.
 */
export function deserializeEnvelope(fields: string[]): WebhookStreamEnvelope | null {
  for (let i = 0; i + 1 < fields.length; i += 2) {
    if (fields[i] === ENVELOPE_FIELD) {
      try {
        const parsed = JSON.parse(fields[i + 1]) as WebhookStreamEnvelope;
        if (!parsed || !Array.isArray(parsed.messages) || typeof parsed.provider !== 'string') {
          return null;
        }
        return parsed;
      } catch {
        return null;
      }
    }
  }
  return null;
}

/**
 * Shape of one XREADGROUP entry: [entryId, [field, value, field, value, ...]].
 * ioredis returns the raw RESP array, which we narrow here.
 */
export type RawStreamEntry = [string, string[]];

/**
 * Decode the entries returned by XREADGROUP for a single stream into typed
 * WebhookStreamEntry objects. Entries whose payload cannot be decoded are
 * still returned with a null envelope so the caller can ACK + drop them
 * (poison-message handling) instead of redelivering forever.
 */
export function decodeStreamEntries(
  rawEntries: RawStreamEntry[]
): Array<{ id: string; envelope: WebhookStreamEnvelope | null }> {
  return rawEntries.map(([id, fields]) => ({
    id,
    envelope: deserializeEnvelope(fields),
  }));
}

/**
 * Sort decoded entries so that, when their batches are flattened, all messages
 * for a given device are processed in ascending timestamp order.
 *
 * Each stream entry is a whole batch (potentially many devices); within a
 * batch the normalizer already sorts contexts per-device by timestamp. Across
 * entries we preserve receipt order (FIFO), which keeps a single device's
 * batches in the order they arrived. This is the conservative "correct over
 * clever" ordering the design calls for.
 */
export function orderEntriesForProcessing(entries: WebhookStreamEntry[]): WebhookStreamEntry[] {
  return [...entries].sort((a, b) => {
    if (a.envelope.receivedAt !== b.envelope.receivedAt) {
      return a.envelope.receivedAt - b.envelope.receivedAt;
    }
    // Tie-break on the monotonic Redis entry id (millis-seq) to keep FIFO.
    return compareEntryIds(a.id, b.id);
  });
}

/** Compare two Redis stream entry ids ("<ms>-<seq>") numerically. */
export function compareEntryIds(a: string, b: string): number {
  const [aMs, aSeq] = a.split('-').map((n) => Number(n));
  const [bMs, bSeq] = b.split('-').map((n) => Number(n));
  if (aMs !== bMs) return aMs - bMs;
  return (aSeq || 0) - (bSeq || 0);
}
