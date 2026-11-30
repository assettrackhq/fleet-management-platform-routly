/**
 * System states are global rows; their display is per organization (#146).
 * One org admin's colour edit of Moving must not repaint another org's map.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const shouldRunIntegrationTests = process.env.RUN_INTEGRATION_TESTS === 'true';
const describeIntegration = shouldRunIntegrationTests ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
const orgIds: Record<'a' | 'b', string> = { a: '', b: '' };
let movingId: string;
let defaultDisplay: unknown;

function as(org: 'a' | 'b', role = 'ADMIN') {
  return { 'x-test-org-id': orgIds[org], 'x-test-user-id': `display-${org}`, 'x-test-role': role };
}

async function movingColor(org: 'a' | 'b'): Promise<unknown> {
  const res = await app.inject({
    method: 'GET',
    url: '/v1/admin/event-types/moving',
    headers: as(org),
  });
  expect(res.statusCode).toBe(200);
  return res.json().displayConfig?.color;
}

describeIntegration('Event type display override', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    for (const key of ['a', 'b'] as const) {
      const org = await prisma.organization.upsert({
        where: { slug: `test-display-override-${key}` },
        update: {},
        create: { name: `Display Override ${key}`, slug: `test-display-override-${key}` },
      });
      orgIds[key] = org.id;
    }
    const moving = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { slug: 'moving' } });
    movingId = moving.id;
    defaultDisplay = moving.displayConfig;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.eventTypeDisplayOverride.deleteMany({
      where: { organizationId: { in: Object.values(orgIds) } },
    });
    await prisma.organization.deleteMany({ where: { id: { in: Object.values(orgIds) } } });
    if (app) await app.close();
  });

  it("one org's display edit of a system type leaves the other org's alone", async () => {
    const before = await movingColor('b');
    const res = await app.inject({
      method: 'PATCH',
      url: `/v1/admin/event-types/${movingId}`,
      headers: as('a'),
      payload: { displayConfig: { showOnMap: true, showInUnitList: true, color: 'event-pink' } },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().displayOverridden).toBe(true);

    expect(await movingColor('a')).toBe('event-pink');
    expect(await movingColor('b')).toBe(before);

    const { loadStateDisplays } = await import('../../services/fleetStream/activeStates/index.js');
    expect((await loadStateDisplays(prisma, orgIds.a)).get('moving')?.display.color).toBe(
      'event-pink'
    );
    expect((await loadStateDisplays(prisma, orgIds.b)).get('moving')?.display.color).toBe(before);

    const global = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { id: movingId } });
    expect(global.displayConfig).toEqual(defaultDisplay);
  });

  it('refuses an org admin anything but display on a system type', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/v1/admin/event-types/${movingId}`,
      headers: as('a'),
      payload: { name: 'Driving' },
    });
    expect(res.statusCode).toBe(403);
  });

  it('resets to the default by dropping the override', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/v1/admin/event-types/${movingId}/display-override`,
      headers: as('a'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().displayOverridden).toBe(false);
    expect(await movingColor('a')).toBe(await movingColor('b'));
  });
});
