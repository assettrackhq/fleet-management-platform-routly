/**
 * POST /webhook/:provider with the ingestion buffer on.
 *
 * With WEBHOOK_BUFFER_ENABLED the route queues the batch on a Redis stream and
 * answers 202 instead of processing it inline. The buffer is read once, when
 * the app is built, so this path needs an app of its own. The stream, group
 * and lock keys are this suite's, so its worker never reads anybody else's.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const BUFFER_ENV = {
  WEBHOOK_BUFFER_ENABLED: 'true',
  // The buffer is a Redis stream; the in-memory test double has no streams.
  REDIS_MOCK: 'false',
  WEBHOOK_BUFFER_STREAM: 'test:contracts:webhook',
  WEBHOOK_BUFFER_GROUP: 'test-contracts',
  WEBHOOK_BUFFER_LOCK_KEY: 'test:contracts:webhook:lock',
  GENERIC_WEBHOOK_SECRET: 'buffered-contract-secret',
};

let app: FastifyInstance;

describeIntegration('POST /webhook/:provider through the buffer', () => {
  beforeAll(async () => {
    Object.assign(process.env, BUFFER_ENV);
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
  });

  afterAll(async () => {
    if (app) {
      await app.redis.del(BUFFER_ENV.WEBHOOK_BUFFER_STREAM, BUFFER_ENV.WEBHOOK_BUFFER_LOCK_KEY);
      await app.close();
    }
    for (const key of Object.keys(BUFFER_ENV)) delete process.env[key];
  });

  it('queues the batch and answers 202 with its message id', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/webhook/generic',
      headers: { 'x-webhook-secret': BUFFER_ENV.GENERIC_WEBHOOK_SECRET },
      payload: [
        {
          ident: 'buffered-ident-1',
          timestamp: new Date().toISOString(),
          latitude: 59.33,
          longitude: 18.06,
        },
      ],
    });
    expect(res.statusCode).toBe(202);
    expect(res.json()).toEqual({ success: true, queued: 1, messageId: expect.any(String) });
  });
});
