import { Prisma, type PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import type { DurableState, DurableStates } from './redis/types.js';

const PAGE = 5000;

/** Postgres side of the calculator state; see `DurableStates`. */
function createDurableStates(prisma: PrismaClient): DurableStates {
  return {
    async save(rows: DurableState[]): Promise<void> {
      if (rows.length === 0) return;
      await prisma.$executeRaw(Prisma.sql`
        INSERT INTO "calculator_state" ("calculator", "device_key", "state", "expires_at", "updated_at")
        SELECT c, k, s::jsonb, e, now()
        FROM unnest(
          ${rows.map((r) => r.calculatorName)}::text[],
          ${rows.map((r) => r.deviceKey)}::text[],
          ${rows.map((r) => JSON.stringify(r.state))}::text[],
          ${rows.map((r) => r.expiresAt)}::timestamptz[]
        ) AS t(c, k, s, e)
        ON CONFLICT ("calculator", "device_key") DO UPDATE SET
          "state" = EXCLUDED."state",
          "expires_at" = EXCLUDED."expires_at",
          "updated_at" = EXCLUDED."updated_at"
      `);
    },

    async remove(calculatorName, deviceKey): Promise<void> {
      await prisma.calculatorState.deleteMany({ where: { calculator: calculatorName, deviceKey } });
    },

    async loadPage(after, now): Promise<DurableState[]> {
      const rows = await prisma.calculatorState.findMany({
        where: {
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          ...(after
            ? {
                AND: [
                  {
                    OR: [
                      { calculator: { gt: after.calculatorName } },
                      { calculator: after.calculatorName, deviceKey: { gt: after.deviceKey } },
                    ],
                  },
                ],
              }
            : {}),
        },
        orderBy: [{ calculator: 'asc' }, { deviceKey: 'asc' }],
        take: PAGE,
      });
      return rows.map((row) => ({
        calculatorName: row.calculator,
        deviceKey: row.deviceKey,
        state: row.state,
        expiresAt: row.expiresAt,
      }));
    },
  };
}

/**
 * Gives the state manager its durable half. After prisma, which Redis is
 * registered ahead of, so the manager is made first and handed the store here.
 */
async function calculatorStatePlugin(fastify: FastifyInstance) {
  fastify.stateManager.attachDurable(createDurableStates(fastify.prisma));
}

export default fp(calculatorStatePlugin, {
  name: 'calculatorState',
  fastify: '5.x',
  dependencies: ['prisma', 'redis'],
});
