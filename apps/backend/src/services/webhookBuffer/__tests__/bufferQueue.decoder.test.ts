import { describe, expect, it } from 'vitest';
import type { WebhookStreamEntry } from '../../../plugins/webhookBuffer/types.js';
import {
  compareEntryIds,
  decodeStreamEntries,
  deserializeEnvelope,
  orderEntriesForProcessing,
  serializeEnvelope,
} from '../decoderUtils.js';
import { envelope } from './bufferQueue.fixtures.js';

describe('decoderUtils: serialize/deserialize round-trip', () => {
  it('round-trips an envelope through serialize -> deserialize unchanged', () => {
    const env = envelope({
      messages: [
        { ident: 'a', timestamp: 1, 'position.latitude': 59.3, nested: { x: 1 } },
        { 'device.id': 42, timestamp: 2 },
      ],
    });
    const [field, value] = serializeEnvelope(env);
    expect(field).toBe('payload');
    const decoded = deserializeEnvelope([field, value]);
    expect(decoded).toEqual(env);
  });

  it('returns null for a missing payload field', () => {
    expect(deserializeEnvelope(['other', 'x'])).toBeNull();
  });

  it('returns null for malformed JSON (poison entry)', () => {
    expect(deserializeEnvelope(['payload', '{not json'])).toBeNull();
  });

  it('returns null when required envelope shape is absent', () => {
    expect(deserializeEnvelope(['payload', JSON.stringify({ provider: 'x' })])).toBeNull();
    expect(deserializeEnvelope(['payload', JSON.stringify({ messages: [] })])).toBeNull();
  });

  it('decodeStreamEntries surfaces poison entries with a null envelope', () => {
    const good = serializeEnvelope(envelope());
    const decoded = decodeStreamEntries([
      ['1-0', [...good]],
      ['2-0', ['payload', 'garbage']],
    ]);
    expect(decoded[0].envelope).not.toBeNull();
    expect(decoded[1].envelope).toBeNull();
  });
});

describe('decoderUtils: ordering + helpers', () => {
  it('compareEntryIds compares ms then seq numerically', () => {
    expect(compareEntryIds('10-0', '2-0')).toBeGreaterThan(0);
    expect(compareEntryIds('5-1', '5-2')).toBeLessThan(0);
    expect(compareEntryIds('5-1', '5-1')).toBe(0);
  });

  it('orderEntriesForProcessing sorts by receivedAt (FIFO), tie-break by entry id', () => {
    const entries: WebhookStreamEntry[] = [
      { id: '3-0', envelope: envelope({ receivedAt: 300, messageId: 'c' }) },
      { id: '1-0', envelope: envelope({ receivedAt: 100, messageId: 'a' }) },
      { id: '2-1', envelope: envelope({ receivedAt: 100, messageId: 'b' }) },
    ];
    const ordered = orderEntriesForProcessing(entries);
    // receivedAt 100 entries come first; among them the lower entry id (1-0) wins.
    expect(ordered.map((e) => e.envelope.messageId)).toEqual(['a', 'b', 'c']);
  });
});
