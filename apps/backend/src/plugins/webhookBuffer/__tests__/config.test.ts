import { afterEach, describe, expect, it } from 'vitest';
import { resolveWebhookBufferConfig } from '../index.js';

const TOUCHED = [
  'WEBHOOK_BUFFER_ENABLED',
  'WEBHOOK_BUFFER_STREAM',
  'WEBHOOK_BUFFER_GROUP',
  'WEBHOOK_BUFFER_READ_BATCH',
  'WEBHOOK_BUFFER_MAX_STREAM_LENGTH',
  'WEBHOOK_BUFFER_BLOCK_MS',
  'WEBHOOK_BUFFER_LOCK_TTL_MS',
];

afterEach(() => {
  for (const key of TOUCHED) delete process.env[key];
});

describe('resolveWebhookBufferConfig', () => {
  it('defaults to DISABLED when the flag is unset (shipped default)', () => {
    delete process.env.WEBHOOK_BUFFER_ENABLED;
    expect(resolveWebhookBufferConfig().enabled).toBe(false);
  });

  it('stays disabled for any value other than exactly "true"', () => {
    for (const v of ['false', '1', 'TRUE', 'yes', '']) {
      process.env.WEBHOOK_BUFFER_ENABLED = v;
      expect(resolveWebhookBufferConfig().enabled).toBe(false);
    }
  });

  it('enables only on exactly "true"', () => {
    process.env.WEBHOOK_BUFFER_ENABLED = 'true';
    expect(resolveWebhookBufferConfig().enabled).toBe(true);
  });

  it('uses sane defaults for stream/group/batch/back-pressure', () => {
    const c = resolveWebhookBufferConfig();
    expect(c.streamKey).toBe('webhook:messages');
    expect(c.consumerGroup).toBe('webhook-workers');
    expect(c.readBatchSize).toBe(128);
    expect(c.maxStreamLength).toBe(100000);
    expect(c.lockKey).toBe('webhook:worker:lock');
  });

  it('reads numeric overrides and ignores invalid ones', () => {
    process.env.WEBHOOK_BUFFER_READ_BATCH = '50';
    process.env.WEBHOOK_BUFFER_MAX_STREAM_LENGTH = '0';
    process.env.WEBHOOK_BUFFER_BLOCK_MS = 'not-a-number';
    const c = resolveWebhookBufferConfig();
    expect(c.readBatchSize).toBe(50);
    expect(c.maxStreamLength).toBe(0); // 0 = back-pressure disabled
    expect(c.blockMs).toBe(5000); // invalid -> default
  });
});
