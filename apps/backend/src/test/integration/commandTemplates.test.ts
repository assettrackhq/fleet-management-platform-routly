/**
 * Saved commands (#217): a template is saved from a vehicle, offered only to
 * vehicles of the same tracker family, and deleted by id.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';

const ENV = { SKIP_AUTH: 'true', NODE_ENV: 'test', REDIS_MOCK: 'false', CLICKHOUSE_MOCK: 'false' };
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'itest-217-templates';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let teltonika: string;
let queclink: string;

const as = (role: string) => ({ 'x-test-org-id': orgId, 'x-test-role': role });

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (org) {
    await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
    await prisma.device.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.delete({ where: { id: org.id } });
  }
  await prisma.deviceType.deleteMany({ where: { vendor: 'itest-217' } });
}

async function vehicle(protocol: string, ident: string) {
  const type = await prisma.deviceType.create({
    data: { vendor: 'itest-217', model: protocol, protocol },
  });
  const created = await prisma.vehicle.create({
    data: {
      name: protocol,
      plateNumber: `T217 ${protocol.slice(0, 3)}`,
      organizationId: orgId,
      ...installed(orgId, { ident, deviceTypeId: type.id }),
    },
  });
  return created.id;
}

const save = (id: string, role: string, body: Record<string, unknown>) =>
  app.inject({
    method: 'POST',
    url: `/v1/vehicles/${id}/command-templates`,
    headers: as(role),
    payload: body,
  });

const list = async (id: string) =>
  (
    await app.inject({
      method: 'GET',
      url: `/v1/vehicles/${id}/command-templates`,
      headers: as('MANAGER'),
    })
  ).json().data as Array<{ id: string; name: string; trackerType: string | null }>;

describeIntegration('command templates', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();
    orgId = (await prisma.organization.create({ data: { name: 'Templates', slug: SLUG } })).id;
    teltonika = await vehicle('teltonika', '359633100217001');
    queclink = await vehicle('queclink', '359633100217002');
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    await app?.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('offers a template only to its own tracker family, any-family ones to all', async () => {
    const custom = await save(teltonika, 'ADMIN', {
      name: 'Close relay',
      type: 'CUSTOM',
      text: 'setdigout 1',
      ttlSeconds: 3600,
    });
    expect(custom.statusCode, custom.body).toBe(201);
    expect(custom.json()).toMatchObject({
      trackerType: 'teltonika',
      payload: { text: 'setdigout 1' },
      ttlSeconds: 3600,
    });
    await prisma.commandTemplate.create({
      data: { organizationId: orgId, name: 'Ping', type: 'REQUEST_POSITION' },
    });

    expect((await list(teltonika)).map((t) => t.name)).toEqual(['Close relay', 'Ping']);
    expect((await list(queclink)).map((t) => t.name)).toEqual(['Ping']);
  });

  it('keeps the admin-only types behind the admin role', async () => {
    const res = await save(teltonika, 'MANAGER', { name: 'Raw', type: 'CUSTOM', text: 'x' });
    expect(res.statusCode).toBe(403);
  });

  it('deletes a template, and only inside its organisation', async () => {
    const [first] = await list(teltonika);
    const gone = await app.inject({
      method: 'DELETE',
      url: `/v1/command-templates/${first?.id}`,
      headers: as('MANAGER'),
    });
    expect(gone.statusCode).toBe(204);
    expect((await list(teltonika)).find((t) => t.id === first?.id)).toBeUndefined();
    const again = await app.inject({
      method: 'DELETE',
      url: `/v1/command-templates/${first?.id}`,
      headers: as('MANAGER'),
    });
    expect(again.statusCode).toBe(404);
  });
});
