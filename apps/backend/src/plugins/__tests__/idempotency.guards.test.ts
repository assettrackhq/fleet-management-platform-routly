import { request as httpRequest } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { closeHarness, harness, post } from './idempotency.fixtures.js';

afterEach(closeHarness);

describe('Idempotency-Key', () => {
  it('refuses a key sent twice with 400, though Node joins the two into one valid-looking value', async () => {
    // Over a real socket: `inject` joins a repeated header before Node sees
    // it, so only a real request shows the server two.
    const { app, calls } = await harness();
    const address = await app.listen({ port: 0, host: '127.0.0.1' });
    const { port } = new URL(address);
    const response = await new Promise<{ status: number; body: string }>((resolve, reject) => {
      const outgoing = httpRequest(
        {
          host: '127.0.0.1',
          port,
          method: 'POST',
          path: '/v1/things',
          // As a list, Node sends exactly these: Host and length included.
          headers: [
            ['host', `127.0.0.1:${port}`],
            ['content-type', 'application/json'],
            ['content-length', '2'],
            ['idempotency-key', 'first'],
            ['Idempotency-Key', 'second'],
          ].flat(),
        },
        (incoming) => {
          let body = '';
          incoming.on('data', (chunk) => {
            body += chunk;
          });
          incoming.on('end', () => resolve({ status: incoming.statusCode ?? 0, body }));
        }
      );
      outgoing.on('error', reject);
      outgoing.end('{}');
    });

    expect(response.status).toBe(400);
    expect(JSON.parse(response.body)).toMatchObject({ errorCode: 'INVALID_IDEMPOTENCY_KEY' });
    expect(calls.count).toBe(0);
  });

  it('fails open when the store is down', async () => {
    const broken = {
      acquire: async () => {
        throw new Error('ECONNREFUSED');
      },
      complete: async () => {},
      release: async () => {},
    };
    const { app, calls } = await harness(broken);
    const response = await post(app, '/v1/things', { a: 1 }, { 'idempotency-key': 'k' });

    expect(response.statusCode).toBe(201);
    expect(calls.count).toBe(1);
  });

  it('refuses a control command from a key with 503 when the store is down, rather than run it unprotected', async () => {
    const broken = {
      acquire: async () => {
        throw new Error('ECONNREFUSED');
      },
      complete: async () => {},
      release: async () => {},
    };
    const { app, calls } = await harness(broken);
    const headers = { 'idempotency-key': 'cut-1', 'x-api-key-id': 'key-1' };
    const res = await post(app, '/v1/command', { type: 'ENGINE_STOP' }, headers);

    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ errorCode: 'SERVICE_UNAVAILABLE' });
    expect(calls.count).toBe(0);
  });

  it('sends a control command from a key normally while the store is up', async () => {
    const { app, calls } = await harness();
    const headers = { 'idempotency-key': 'cut-2', 'x-api-key-id': 'key-1' };
    const res = await post(app, '/v1/command', { type: 'ENGINE_STOP' }, headers);

    expect(res.statusCode).toBe(200);
    expect(calls.count).toBe(1);
  });
});
