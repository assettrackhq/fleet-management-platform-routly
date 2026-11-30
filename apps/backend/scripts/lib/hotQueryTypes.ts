import type { PrismaClient } from '@prisma/client';

/**
 * The queries `db:explain` plans, in one list: a later issue that adds or
 * reshapes a hot query adds or edits its entry here, so its plan before and
 * after goes in the PR.
 *
 * Where a service takes a bare Prisma client the entry calls it, so the plan
 * is the code's own. The others need a request or a Fastify instance, so they
 * repeat the call the handler makes; keep them in step with the file named.
 */
export interface HotContext {
  organizationId: string;
  userId: string;
  vehicleId: string;
  subscriptionId: string;
  from: Date;
  to: Date;
}

export interface HotQuery {
  name: string;
  run: (prisma: PrismaClient, ctx: HotContext) => Promise<unknown>;
}

export const page = { skip: 0, take: 50 };

/** A keyset cursor from the middle of the window: where page N of a long list starts. */
export const midHistory = (from: Date, to: Date) => ({
  id: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
  at: new Date((from.getTime() + to.getTime()) / 2).toISOString(),
});
