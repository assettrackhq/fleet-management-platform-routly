import Fastify from 'fastify';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { listResponse, paginatedResponse, responseSchemas } from '../../lib/openapi/response.js';
import responseCheckPlugin from '../responseCheck.js';

const savedEnv = process.env.NODE_ENV;

async function buildApp() {
  const app = Fastify({ logger: false });
  await app.register(responseCheckPlugin);

  const item = z.looseObject({ id: z.string(), name: z.string() });
  const ok = responseSchemas({ 200: listResponse(item) });
  app.get(
    '/ok',
    { schema: { response: ok.response }, config: { responseSchemas: ok.check } },
    async (_req, reply) => reply.send({ data: [{ id: '1', name: 'a', extra: 'kept' }] })
  );

  const bad = responseSchemas({ 200: listResponse(item) });
  app.get(
    '/bad',
    { schema: { response: bad.response }, config: { responseSchemas: bad.check } },
    // `name` is required by the schema but missing here.
    async (_req, reply) => reply.send({ data: [{ id: '1' }] })
  );

  app.get('/unchecked', async (_req, reply) => reply.send({ anything: true }));

  app.get('/file', async (_req, reply) =>
    reply.header('content-type', 'text/csv').send('a,b\n1,2\n')
  );

  return app;
}

describe('responseCheck', () => {
  beforeEach(() => {
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    process.env.NODE_ENV = savedEnv;
    vi.restoreAllMocks();
  });

  test('matching responses pass through with unlisted fields intact', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/ok' });
    expect(res.statusCode).toBe(200);
    // The serializer must not amputate fields the loose schema omits.
    expect(res.json()).toEqual({ data: [{ id: '1', name: 'a', extra: 'kept' }] });
    await app.close();
  });

  test('a mismatch fails the request under test', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/bad' });
    expect(res.statusCode).toBe(500);
    await app.close();
  });

  test('routes without a schema and non-JSON payloads are skipped', async () => {
    const app = await buildApp();
    expect((await app.inject({ method: 'GET', url: '/unchecked' })).statusCode).toBe(200);
    const file = await app.inject({ method: 'GET', url: '/file' });
    expect(file.statusCode).toBe(200);
    expect(file.body).toBe('a,b\n1,2\n');
    await app.close();
  });

  test('outside tests a mismatch warns instead of failing', async () => {
    process.env.NODE_ENV = 'development';
    const app = await buildApp();
    const warn = vi.spyOn(app.log, 'warn');
    const res = await app.inject({ method: 'GET', url: '/bad' });
    expect(res.statusCode).toBe(200);
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[1] ?? warn.mock.calls[0]?.[0])).toContain(
      'Response schema mismatch'
    );
    await app.close();
  });

  test('responseSchemas produces paginated envelopes', () => {
    const made = responseSchemas({
      200: paginatedResponse(z.looseObject({ id: z.string() })),
    });
    const json = made.response[200] as { properties: Record<string, unknown>; required: string[] };
    expect(Object.keys(json.properties).sort()).toEqual(['data', 'pagination']);
    expect(json.required).toContain('data');
  });
});
