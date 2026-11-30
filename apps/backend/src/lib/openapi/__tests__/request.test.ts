import swagger from '@fastify/swagger';
import Fastify from 'fastify';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { queryBoolean } from '../../../schemas/common.js';
import { documentRequest, requestSchemas } from '../request.js';

const createBody = z.object({
  name: z.string().min(1),
  expiresOn: z.coerce.date().optional(),
  amount: z.number().positive().optional(),
});
const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  includeGeometry: queryBoolean('Include geometry.'),
});

type Spec = {
  paths: Record<
    string,
    Record<
      string,
      {
        requestBody?: {
          content: Record<
            string,
            { schema: { properties: Record<string, Record<string, unknown>>; required?: string[] } }
          >;
        };
        parameters?: { name: string; in: string; required?: boolean }[];
      }
    >
  >;
};

async function buildApp() {
  const app = Fastify({ logger: false });
  await app.register(swagger, {
    openapi: { info: { title: 't', version: '1' } },
    transform: documentRequest,
  });

  app.post('/things', { schema: { ...requestSchemas({ body: createBody }) } }, async (request) => ({
    received: request.body,
  }));
  app.get('/things', { schema: { ...requestSchemas({ query: listQuery }) } }, async (request) => ({
    received: request.query,
  }));
  app.post(
    '/guarded',
    {
      schema: {
        ...requestSchemas({ body: createBody }),
        body: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
      },
    },
    async () => ({ ok: true })
  );
  await app.ready();
  return app;
}

describe('requestSchemas', () => {
  test('documents the body the handler parses', async () => {
    const app = await buildApp();
    const spec = app.swagger() as unknown as Spec;
    const schema = spec.paths['/things'].post.requestBody?.content['application/json'].schema;

    expect(Object.keys(schema?.properties ?? {})).toEqual(['name', 'expiresOn', 'amount']);
    expect(schema?.required).toEqual(['name']);
    // `positive()` is "greater than 0", which OpenAPI 3.0 writes as a flag.
    expect(schema?.properties.amount).toMatchObject({ minimum: 0, exclusiveMinimum: true });
    await app.close();
  });

  test('documents the query as optional parameters where the schema has defaults', async () => {
    const app = await buildApp();
    const spec = app.swagger() as unknown as Spec;
    const params = spec.paths['/things'].get.parameters ?? [];

    expect(params.map((p) => [p.name, p.in, p.required ?? false])).toEqual([
      ['page', 'query', false],
      ['includeGeometry', 'query', false],
    ]);
    await app.close();
  });

  test('adds no validation: the handler sees what was sent, as its Zod will', async () => {
    const app = await buildApp();

    // Ajv would have coerced 123 to "123" and refused a date-only value as not
    // a date-time; the handler's own Zod is the one that decides.
    const body = await app.inject({
      method: 'POST',
      url: '/things',
      payload: { name: 123, expiresOn: '2027-05-01' },
    });
    expect(body.statusCode).toBe(200);
    expect(body.json()).toEqual({ received: { name: 123, expiresOn: '2027-05-01' } });

    // "1" reaches the handler as the text "1": the docs fragment is not
    // compiled, so no Ajv coerced the flag ahead of the handler's Zod.
    const query = await app.inject({ method: 'GET', url: '/things?includeGeometry=1' });
    expect(query.statusCode).toBe(200);
    expect(query.json()).toEqual({ received: { includeGeometry: '1' } });
    await app.close();
  });

  test('a JSON schema the route declares itself still validates', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'POST', url: '/guarded', payload: {} });
    expect(res.statusCode).toBe(400);

    // …while the document describes the Zod the handler parses.
    const spec = app.swagger() as unknown as Spec;
    const schema = spec.paths['/guarded'].post.requestBody?.content['application/json'].schema;
    expect(Object.keys(schema?.properties ?? {})).toEqual(['name', 'expiresOn', 'amount']);
    await app.close();
  });

  test('states a default of "now" in words, so the document is the same every run', async () => {
    const app = Fastify({ logger: false });
    await app.register(swagger, {
      openapi: { info: { title: 't', version: '1' } },
      transform: documentRequest,
    });
    const body = z.object({ at: z.coerce.date().default(() => new Date()) });
    app.post('/at', { schema: { ...requestSchemas({ body }) } }, async () => ({}));
    await app.ready();

    const spec = app.swagger() as unknown as Spec;
    const at = spec.paths['/at'].post.requestBody?.content['application/json'].schema.properties.at;
    expect(at).toEqual({
      type: 'string',
      format: 'date-time',
      description: 'Defaults to the time of the request.',
    });
    await app.close();
  });
});
