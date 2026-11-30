import { describe, expect, it } from 'vitest';
import { BufferQueue } from '../bufferQueue.js';
import { envelope, GROUP, STREAM } from './bufferQueue.fixtures.js';
import { FakeStreamRedis } from './fakeStreamRedis.js';

describe('BufferQueue against a fake Redis Streams', () => {
  it('append -> readNew round-trips the envelope and tracks length', async () => {
    const redis = new FakeStreamRedis();
    const queue = new BufferQueue(redis, STREAM, GROUP);
    await queue.ensureGroup();

    expect(await queue.length()).toBe(0);
    const env = envelope({ messageId: 'q-1' });
    await queue.append(env);
    expect(await queue.length()).toBe(1);

    const read = await queue.readNew('consumer-1', 10, 0);
    expect(read).toHaveLength(1);
    expect(read[0].envelope).toEqual(env);
  });

  it('ensureGroup is idempotent (swallows BUSYGROUP)', async () => {
    const redis = new FakeStreamRedis();
    const queue = new BufferQueue(redis, STREAM, GROUP);
    await queue.ensureGroup();
    await expect(queue.ensureGroup()).resolves.toBeUndefined();
  });

  it('ack removes entries from the pending list', async () => {
    const redis = new FakeStreamRedis();
    const queue = new BufferQueue(redis, STREAM, GROUP);
    await queue.ensureGroup();
    await queue.append(envelope());

    const read = await queue.readNew('consumer-1', 10, 0);
    expect(redis.pendingIds()).toHaveLength(1);
    await queue.ack(read.map((e) => e.id));
    expect(redis.pendingIds()).toHaveLength(0);
  });

  it('caps the stream at MAXLEN so retained entries cannot grow without bound', async () => {
    const redis = new FakeStreamRedis();
    const queue = new BufferQueue(redis, STREAM, GROUP, 3);
    await queue.ensureGroup();

    for (let i = 0; i < 10; i++) await queue.append(envelope({ messageId: `m-${i}` }));

    // Without MAXLEN this would be 10 and would keep growing forever, since
    // XACK never removes entries from the stream.
    expect(await queue.length()).toBe(3);
  });

  it('backlog() drains to zero after processing even though XLEN stays high', async () => {
    const redis = new FakeStreamRedis();
    const queue = new BufferQueue(redis, STREAM, GROUP);
    await queue.ensureGroup();

    for (let i = 0; i < 5; i++) await queue.append(envelope({ messageId: `m-${i}` }));
    expect(await queue.backlog()).toBe(5);

    const read = await queue.readNew('consumer-1', 10, 0);
    await queue.ack(read.map((e) => e.id));

    // The regression: XLEN still reports every entry ever appended, so using it
    // for back-pressure permanently rejects new batches once it passes the
    // ceiling. The real backlog is zero — everything has been processed.
    expect(await queue.length()).toBe(5);
    expect(await queue.backlog()).toBe(0);
  });

  it('backlog() counts delivered-but-unacknowledged entries as still queued', async () => {
    const redis = new FakeStreamRedis();
    const queue = new BufferQueue(redis, STREAM, GROUP);
    await queue.ensureGroup();

    await queue.append(envelope({ messageId: 'a' }));
    await queue.append(envelope({ messageId: 'b' }));
    await queue.readNew('consumer-1', 10, 0); // delivered, not ack'd

    expect(await queue.backlog()).toBe(2);
  });

  it('backlog() falls back to XLEN when the group reports no lag field', async () => {
    const redis = new FakeStreamRedis();
    const queue = new BufferQueue(redis, STREAM, GROUP);
    await queue.ensureGroup();
    await queue.append(envelope());

    // Redis < 7 omits `lag`; the conservative fallback is XLEN.
    redis.xinfo = async () => [['name', GROUP, 'pending', 0]];
    expect(await queue.backlog()).toBe(1);
  });
});
