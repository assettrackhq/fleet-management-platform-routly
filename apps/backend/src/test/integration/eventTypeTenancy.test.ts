/**
 * Custom event types belong to one organization (#333). Another organization's
 * ADMIN does not see them, cannot edit or delete them, and the pipeline does
 * not evaluate them for its vehicles; a system type stays visible to everyone
 * and read-only except for the organization's own display.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ENV = { SKIP_AUTH: 'true', NODE_ENV: 'test' };
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG_A = 'itest-333-a';
const SLUG_B = 'itest-333-b';
const CUSTOM = 'itest-333-custom';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgA: string;
let orgB: string;
let customId: string;

const as = (organizationId: string) => ({
  'x-test-org-id': organizationId,
  'x-test-role': 'ADMIN',
});

const body = (slug: string) => ({
  name: slug,
  slug,
  domain: 'FUEL',
  triggerType: 'THRESHOLD',
  triggerConfig: { field: 'itest.threshold', operator: 'gt', value: 90, unit: 'km/h' },
  severity: 'LOW',
  isActive: true,
});

describeIntegration('Event type tenancy', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await prisma.organization.deleteMany({ where: { slug: { in: [SLUG_A, SLUG_B] } } });
    orgA = (await prisma.organization.create({ data: { name: 'A', slug: SLUG_A } })).id;
    orgB = (await prisma.organization.create({ data: { name: 'B', slug: SLUG_B } })).id;

    const created = await app.inject({
      method: 'POST',
      url: '/v1/admin/event-types',
      headers: as(orgA),
      payload: body(CUSTOM),
    });
    expect(created.statusCode, created.body).toBe(201);
    customId = created.json().id;
  });

  afterAll(async () => {
    // The organization owns its custom types; deleting it removes them.
    if (prisma) {
      await prisma.organization.deleteMany({ where: { slug: { in: [SLUG_A, SLUG_B] } } });
    }
    if (app) await app.close();
  });

  it('stores the type under the caller’s organization and domain', async () => {
    const row = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { id: customId } });
    expect(row.organizationId).toBe(orgA);
    expect(row.domain).toBe('FUEL');
    expect(row.isSystem).toBe(false);
  });

  it('lists the type for its organization only, beside the system types', async () => {
    for (const url of ['/v1/admin/event-types', '/v1/event-types']) {
      const own = (await app.inject({ url, headers: as(orgA) })).json().data;
      const other = (await app.inject({ url, headers: as(orgB) })).json().data;

      const slugs = (rows: { slug: string }[]) => rows.map((row) => row.slug);
      expect(slugs(own), url).toContain(CUSTOM);
      expect(slugs(own), url).toContain('parked');
      expect(slugs(other), url).not.toContain(CUSTOM);
      expect(slugs(other), url).toContain('parked');
    }
  });

  it('answers 404 to another organization reading, editing or deleting it', async () => {
    const read = await app.inject({
      url: `/v1/admin/event-types/${CUSTOM}`,
      headers: as(orgB),
    });
    const edit = await app.inject({
      method: 'PATCH',
      url: `/v1/admin/event-types/${customId}`,
      headers: as(orgB),
      payload: { name: 'Hijacked' },
    });
    const remove = await app.inject({
      method: 'DELETE',
      url: `/v1/admin/event-types/${customId}`,
      headers: as(orgB),
    });

    expect([read.statusCode, edit.statusCode, remove.statusCode]).toEqual([404, 404, 404]);
    const row = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { id: customId } });
    expect(row.name).toBe(CUSTOM);
  });

  it('lets its own organization edit it', async () => {
    const edit = await app.inject({
      method: 'PATCH',
      url: `/v1/admin/event-types/${customId}`,
      headers: as(orgA),
      payload: { domain: 'MAINTENANCE' },
    });

    expect(edit.statusCode, edit.body).toBe(200);
    expect(edit.json().domain).toBe('MAINTENANCE');
  });

  it('keeps a system type read-only for an organization admin apart from its display', async () => {
    const system = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { slug: 'parked' } });
    const refused = await app.inject({
      method: 'PATCH',
      url: `/v1/admin/event-types/${system.id}`,
      headers: as(orgB),
      payload: { severity: 'CRITICAL' },
    });
    const display = await app.inject({
      method: 'PATCH',
      url: `/v1/admin/event-types/${system.id}`,
      headers: as(orgB),
      payload: { displayConfig: { showOnMap: false } },
    });
    const removed = await app.inject({
      method: 'DELETE',
      url: `/v1/admin/event-types/${system.id}`,
      headers: as(orgB),
    });

    expect(refused.statusCode).toBe(403);
    expect(display.statusCode, display.body).toBe(200);
    expect(removed.statusCode).toBe(403);
    await prisma.eventTypeDisplayOverride.deleteMany({ where: { organizationId: orgB } });
  });

  it('only applies the custom type to vehicles of its own organization', async () => {
    const mine = await prisma.vehicle.create({
      data: { name: 'Mine', plateNumber: 'T333-A', organizationId: orgA },
    });
    const theirs = await prisma.vehicle.create({
      data: { name: 'Theirs', plateNumber: 'T333-B', organizationId: orgB },
    });
    app.eventConfig.invalidateCache();

    const byVehicle = await app.eventConfig.getAllMergedConfigsForVehicles([mine.id, theirs.id]);
    const slugs = (id: string) => (byVehicle.get(id) ?? []).map((config) => config.slug);

    expect(slugs(mine.id)).toContain(CUSTOM);
    expect(slugs(theirs.id)).not.toContain(CUSTOM);
    expect(slugs(theirs.id)).toContain('parked');
    await prisma.vehicle.deleteMany({ where: { id: { in: [mine.id, theirs.id] } } });
  });
});
