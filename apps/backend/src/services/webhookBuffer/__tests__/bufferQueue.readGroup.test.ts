import { describe, expect, it } from 'vitest';
import { findGroupInfo, parseReadGroupResult } from '../bufferParsers.js';
import { serializeEnvelope } from '../decoderUtils.js';
import { envelope, GROUP, STREAM } from './bufferQueue.fixtures.js';

describe('parseReadGroupResult', () => {
  it('returns [] on null (BLOCK timeout)', () => {
    expect(parseReadGroupResult(null, STREAM)).toEqual([]);
  });

  it('decodes entries for the matching stream key only', () => {
    const good = serializeEnvelope(envelope());
    const result = [[STREAM, [['1-0', [...good]]]]];
    const decoded = parseReadGroupResult(result, STREAM);
    expect(decoded).toHaveLength(1);
    expect(decoded[0].id).toBe('1-0');
    expect(decoded[0].envelope?.provider).toBe('flespi');
  });

  it('ignores entries for a different stream key', () => {
    const good = serializeEnvelope(envelope());
    const result = [['other:stream', [['1-0', [...good]]]]];
    expect(parseReadGroupResult(result, STREAM)).toEqual([]);
  });

  /**
   * The failure this file exists to prevent.
   *
   * The client is built with `keyPrefix: 'routly:'`. ioredis applies it on the
   * way out and does not strip it on the way back, so a read of
   * `webhook:messages` returns a reply describing `routly:webhook:messages`.
   * Comparing the two exactly discarded every batch — and because XREADGROUP
   * had already marked those entries delivered, they stayed in the pending list
   * for ever while the worker saw an empty read, logged nothing and
   * acknowledged nothing. Telemetry stopped arriving and the only symptom was
   * silence.
   *
   * The fake Redis in this file has no prefix, which is exactly why its
   * passing tests said nothing about it.
   */
  it('decodes a reply whose key carries the client key prefix', () => {
    const good = serializeEnvelope(envelope());
    const result = [[`routly:${STREAM}`, [['1-0', [...good]]]]];
    const decoded = parseReadGroupResult(result, STREAM);
    expect(decoded).toHaveLength(1);
    expect(decoded[0].envelope?.provider).toBe('flespi');
  });

  it('still refuses a stream that merely ends in something similar', () => {
    const good = serializeEnvelope(envelope());
    const result = [[`other${STREAM}`, [['1-0', [...good]]]]];
    expect(parseReadGroupResult(result, STREAM)).toEqual([]);
  });

  it('ignores a key that is not a string', () => {
    expect(parseReadGroupResult([[42, [['1-0', ['a', 'b']]]]], STREAM)).toEqual([]);
  });
});

describe('findGroupInfo', () => {
  it('extracts lag/pending for the matching group only', () => {
    const reply = [
      ['name', 'other', 'pending', 9, 'lag', 99],
      ['name', GROUP, 'pending', 2, 'lag', 7],
    ];
    expect(findGroupInfo(reply, GROUP)).toEqual({ lag: 7, pending: 2 });
  });

  it('returns null when the group is absent', () => {
    expect(findGroupInfo([['name', 'other', 'lag', 1]], GROUP)).toBeNull();
    expect(findGroupInfo(null, GROUP)).toBeNull();
  });

  it('reports lag null when Redis returns it as nil (indeterminate)', () => {
    expect(findGroupInfo([['name', GROUP, 'pending', 3, 'lag', null]], GROUP)).toEqual({
      lag: null,
      pending: 3,
    });
  });
});
