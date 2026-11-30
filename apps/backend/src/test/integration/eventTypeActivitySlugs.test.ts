/**
 * A custom event type cannot take a slug the interval engine's built-ins write
 * `Activity` rows under (#315). A stateful custom type opens its intervals
 * under its own slug, so a custom `geofence-visit` or `connectivity` would mix
 * with the engine's intervals in the journal, the timeline and the reports.
 * Both create and rename answer 409; an ordinary slug still saves.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ENV = { SKIP_AUTH: 'true', NODE_ENV: 'test' };
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'itest-315-activity-slugs';
const CUSTOM = 'itest-315-custom';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;

const admin = () => ({ 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' });

const payload = (slug: string) => ({
  name: slug,
  slug,
  triggerType: 'THRESHOLD',
  triggerConfig: { field: 'itest.threshold', operator: 'gt', value: 90, unit: 'km/h' },
  severity: 'LOW',
  stateMode: 'STATEFUL',
  isActive: true,
});

const create = (slug: string) =>
  app.inject({
    method: 'POST',
    url: '/v1/admin/event-types',
    headers: admin(),
    payload: payload(slug),
  });

async function cleanUp() {
  // The organization owns its custom types; deleting it removes them.
  await prisma.organization.deleteMany({ where: { slug: SLUG } });
}

describeIntegration('Custom event types and the built-in activity slugs', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();
    orgId = (await prisma.organization.create({ data: { name: 'Slugs', slug: SLUG } })).id;
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    await app?.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it.each(['geofence-visit', 'connectivity'])('refuses to create a custom %s', async (slug) => {
    const res = await create(slug);
    expect(res.statusCode, res.body).toBe(409);
    expect(await prisma.eventTypeConfig.count({ where: { slug, isSystem: false } })).toBe(0);
  });

  it('saves an ordinary slug, and refuses to rename it to a built-in activity slug', async () => {
    const res = await create(CUSTOM);
    expect(res.statusCode, res.body).toBe(201);
    const { id } = res.json<{ id: string }>();

    for (const slug of ['geofence-visit', 'connectivity']) {
      const renamed = await app.inject({
        method: 'PATCH',
        url: `/v1/admin/event-types/${id}`,
        headers: admin(),
        payload: { slug },
      });
      expect(renamed.statusCode, renamed.body).toBe(409);
    }
    const stored = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { id } });
    expect(stored.slug).toBe(CUSTOM);
  });
});
