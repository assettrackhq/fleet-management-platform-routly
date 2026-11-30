import swagger from '@fastify/swagger';
import Fastify from 'fastify';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { openapiDocument } from '../document.js';
import { documentOperations, fallbackOperationId } from '../postprocess.js';
import { documentRequest, requestSchemas } from '../request.js';

interface Operation {
  operationId?: string;
  security?: unknown[];
  parameters?: { name: string; in: string; description?: string }[];
  responses: Record<string, { content?: Record<string, unknown>; headers?: unknown }>;
  'x-operation-id-generated'?: boolean;
}
type Spec = { paths: Record<string, Record<string, Operation>> };

async function buildSpec(): Promise<Spec> {
  const app = Fastify({ logger: false });
  await app.register(swagger, {
    transform: documentRequest,
    transformObject: documentOperations,
    openapi: { ...openapiDocument },
  });
  const params = z.object({ id: z.string().describe('Thing id.') });
  const query = z.object({ page: z.coerce.number().default(1).describe('1-based page.') });
  app.get(
    '/v1/things/:id',
    { schema: { operationId: 'getThing', ...requestSchemas({ params, query }) } },
    async () => ({})
  );
  app.post('/v1/things', async () => ({}));
  app.get('/health', async () => ({}));
  await app.ready();
  return app.swagger() as unknown as Spec;
}

describe('documentOperations', () => {
  test('descriptions of params and query fields reach the document', async () => {
    const op = (await buildSpec()).paths['/v1/things/{id}'].get;
    const byName = Object.fromEntries((op.parameters ?? []).map((p) => [p.name, p]));
    expect(byName.id.description).toBe('Thing id.');
    expect(byName.page.description).toBe('1-based page.');
  });

  test('an explicit operationId is kept, a missing one is generated and marked', async () => {
    const paths = (await buildSpec()).paths;
    expect(paths['/v1/things/{id}'].get.operationId).toBe('getThing');
    expect(paths['/v1/things/{id}'].get['x-operation-id-generated']).toBeUndefined();
    expect(paths['/v1/things'].post.operationId).toBe('postThings');
    expect(paths['/v1/things'].post['x-operation-id-generated']).toBe(true);
  });

  test('error responses are problem documents; public routes carry no security', async () => {
    const paths = (await buildSpec()).paths;
    const get = paths['/v1/things/{id}'].get;
    expect(Object.keys(get.responses)).toEqual(
      expect.arrayContaining(['400', '401', '403', '404', '429', '500'])
    );
    expect(get.responses['404'].content).toHaveProperty('application/problem+json');
    expect(get.responses['429'].headers).toHaveProperty('Retry-After');
    expect(paths['/health'].get.security).toEqual([]);
    expect(paths['/health'].get.responses['401']).toBeUndefined();
    expect(get.security).toBeUndefined();
  });
});

describe('fallbackOperationId', () => {
  test.each([
    ['get', '/v1/admin/webhooks/{id}', 'getAdminWebhooksById'],
    ['post', '/v1/vehicles/{id}/commands', 'postVehiclesByIdCommands'],
    ['get', '/auth/{*}', 'getAuthWildcard'],
    ['get', '/health/ready', 'getHealthReady'],
  ])('%s %s', (method, path, expected) => {
    expect(fallbackOperationId(method, path)).toBe(expected);
  });
});
