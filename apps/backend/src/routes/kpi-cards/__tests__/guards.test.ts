import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '../../../plugins/errorHandler.js';
import { requireManager, requireTenant } from '../../../plugins/tenant.js';
import kpiCardRoutes from '../index.js';

/**
 * Who may change the board.
 *
 * The cards are organisation-owned — everyone in the fleet sees the same board —
 * so adding, editing and removing one is a manager's job, as it is for alert
 * rules and everything under the fleet routers. This router was the one place
 * where a plain USER could still rewrite a shared artefact.
 *
 * The layout is the exception and the reason this is per route rather than
 * `requireManagerForWrites` on the router: `PUT /layout` is a write, and it
 * writes to the caller's own preferences row. Gating it would leave a user
 * unable to arrange a board they are allowed to read.
 */

const ORG = 'org_test';
const ORIGINAL_SKIP = process.env.SKIP_ADMIN_CHECK;

function buildApp(role: string): FastifyInstance {
  const app = Fastify();

  app.decorate('requireTenant', requireTenant);
  app.decorate('requireManager', requireManager);
  app.decorate('prisma', {
    kpiCard: {
      findMany: async () => [],
      findFirst: async () => ({ id: 'card_1', organizationId: ORG }),
      // Full rows, as Prisma returns them: the routes now carry response
      // schemas, and serializing a sparse mock through one throws instead of
      // answering. The guards under test do not depend on the shape.
      create: async () => ({
        id: 'card_1',
        title: 'New',
        config: {},
        position: 0,
        isActive: true,
      }),
      update: async () => ({
        id: 'card_1',
        title: 'Renamed',
        config: {},
        position: 0,
        isActive: true,
      }),
      delete: async () => ({ id: 'card_1' }),
    },
    userPreferences: { findUnique: async () => null, upsert: async () => ({}) },
    user: { findUniqueOrThrow: async () => ({ organizationId: ORG }) },
  } as never);

  app.addHook('onRequest', async (request) => {
    request.organizationId = ORG;
    request.role = role;
    request.userId = 'usr_test';
  });

  app.setErrorHandler((error: Error, _request, reply) =>
    reply.status(error instanceof AppError ? error.statusCode : 500).send({ error: error.message })
  );

  app.register(kpiCardRoutes);
  return app;
}

describe('kpi-cards write guards', () => {
  let userApp: FastifyInstance;
  let managerApp: FastifyInstance;

  beforeEach(async () => {
    // The bypass is live under NODE_ENV=test, which vitest sets, so a stray
    // SKIP_ADMIN_CHECK in the environment would turn every guard below into a
    // no-op and this file would pass while asserting nothing.
    delete process.env.SKIP_ADMIN_CHECK;
    userApp = buildApp('USER');
    managerApp = buildApp('MANAGER');
    await Promise.all([userApp.ready(), managerApp.ready()]);
  });

  afterEach(async () => {
    if (ORIGINAL_SKIP === undefined) delete process.env.SKIP_ADMIN_CHECK;
    else process.env.SKIP_ADMIN_CHECK = ORIGINAL_SKIP;
    await Promise.all([userApp.close(), managerApp.close()]);
  });

  const writes = [
    { method: 'POST' as const, url: '/v1/kpi-cards', payload: { title: 'New' } },
    {
      method: 'PATCH' as const,
      url: '/v1/kpi-cards/554300e6-f67b-5064-a3c0-71cbb63ca8b6',
      payload: { title: 'X' },
    },
    {
      method: 'DELETE' as const,
      url: '/v1/kpi-cards/554300e6-f67b-5064-a3c0-71cbb63ca8b6',
      payload: undefined,
    },
  ];

  for (const write of writes) {
    it(`refuses ${write.method} from a plain USER`, async () => {
      const response = await userApp.inject(write);
      expect(response.statusCode).toBe(403);
    });

    it(`allows ${write.method} from a MANAGER`, async () => {
      const response = await managerApp.inject(write);
      expect(response.statusCode).not.toBe(403);
      expect(response.statusCode).toBeLessThan(400);
    });
  }

  it('lets a plain USER read the board', async () => {
    const response = await userApp.inject({ method: 'GET', url: '/v1/kpi-cards' });
    expect(response.statusCode).toBe(200);
  });

  it('lets a plain USER save their own arrangement of it', async () => {
    const response = await userApp.inject({
      method: 'PUT',
      url: '/v1/kpi-cards/layout',
      payload: { layout: { lg: [] } },
    });
    expect(response.statusCode).toBeLessThan(400);
  });
});
