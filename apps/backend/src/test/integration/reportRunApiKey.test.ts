import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mintApiKey } from '../../services/apiKeys/index.js';

process.env.SKIP_AUTH = 'false';
process.env.NODE_ENV = 'test';
const integration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;
let app: FastifyInstance;
let organizationId: string;
let templateId: string;
let writeHeaders: Record<string, string>;
let readHeaders: Record<string, string>;
let restrictedHeaders: Record<string, string>;

integration('API key report runs', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    organizationId = (
      await app.prisma.organization.create({
        data: { name: 'Run API key', slug: 'test-run-api-key' },
      })
    ).id;
    const owner = await app.prisma.user.create({
      data: { organizationId, email: 'report-run-api@test.com', role: 'ADMIN' },
    });
    templateId = (
      await app.prisma.reportTemplate.create({
        data: {
          organizationId,
          name: 'API template',
          reportType: 'OBJECTS',
          rowGroupBy: 'VEHICLE',
          config: { reportType: 'OBJECTS', rowGroupBy: 'VEHICLE' },
        },
      })
    ).id;
    await app.prisma.vehicle.create({
      data: { organizationId, name: 'Hidden van', plateNumber: 'API-RUN-1' },
    });
    const key = async (scopes: string[], role: 'ADMIN' | 'USER' = 'ADMIN') => {
      const minted = mintApiKey();
      await app.prisma.apiKey.create({
        data: {
          organizationId,
          createdById: owner.id,
          role,
          name: 'Run key',
          scopes,
          hash: minted.hash,
          prefix: minted.prefix,
        },
      });
      return { 'x-api-key': minted.token };
    };
    writeHeaders = await key(['read', 'write']);
    readHeaders = await key(['read']);
    restrictedHeaders = await key(['read', 'write'], 'USER');
  });
  afterAll(async () => {
    if (organizationId) await app.prisma.organization.delete({ where: { id: organizationId } });
    if (app) await app.close();
  });

  it('requires write for creation, records API trigger, and permits stored export with read', async () => {
    const url = `/v1/reports/templates/${templateId}/runs`;
    expect(
      (await app.inject({ method: 'POST', url, headers: readHeaders, payload: {} })).statusCode
    ).toBe(403);
    const made = await app.inject({ method: 'POST', url, headers: writeHeaders, payload: {} });
    expect(made.statusCode).toBe(202);
    expect(made.json()).toMatchObject({ status: 'QUEUED', trigger: 'API' });
    await app.jobs.tick();
    const exported = await app.inject({
      method: 'GET',
      url: `/v1/reports/runs/${made.json().id}/export?format=csv`,
      headers: readHeaders,
    });
    expect(exported.statusCode).toBe(200);
    expect(exported.headers['content-type']).toContain('text/csv');
  });

  it('never widens an empty requester vehicle scope', async () => {
    const made = await app.inject({
      method: 'POST',
      url: `/v1/reports/templates/${templateId}/runs`,
      headers: restrictedHeaders,
      payload: { vehicleIds: [], groupIds: [] },
    });
    expect(made.statusCode).toBe(202);
    expect(made.json().parameters.restrictedToEmptyScope).toBe(true);
    await app.jobs.tick();
    const stored = await app.inject({
      method: 'GET',
      url: `/v1/reports/runs/${made.json().id}`,
      headers: restrictedHeaders,
    });
    expect(stored.json()).toMatchObject({ status: 'SUCCEEDED', rowCount: 0, result: { rows: [] } });
  });
});
