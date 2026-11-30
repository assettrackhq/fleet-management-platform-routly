import type { MaintenancePlan, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { lockPlan, recomputePlanOrigin } from './origin.js';
import { originsForNewAxes, placeOrigins } from './planOrigins.js';

/** The plan fields a template owns; propagation moves only these. */
const SHARED_FIELDS = [
  'name',
  'notes',
  'intervalMeters',
  'intervalSeconds',
  'intervalDays',
  'leadMeters',
  'leadSeconds',
  'leadDays',
  'isEnabled',
] as const;

export type SharedPatch = Partial<Pick<MaintenancePlan, (typeof SHARED_FIELDS)[number]>>;

/** The engine-hours fields, which a trailer never takes. */
const ENGINE_FIELDS = new Set<string>(['intervalSeconds', 'leadSeconds']);

/**
 * The shared fields a follower takes from a template edit: only those it
 * still has at the template's old value, so a hand-tuned plan keeps its tune.
 * A trailer is never given an engine-hours axis — apply refuses one, and an
 * edit must not slip it in afterwards — though clearing one still reaches it.
 */
function followerSync(
  plan: MaintenancePlan,
  before: SharedPatch,
  patch: SharedPatch,
  unpowered: boolean
): SharedPatch {
  const sync: Record<string, unknown> = {};
  for (const field of SHARED_FIELDS) {
    if (!(field in patch) || plan[field] !== before[field]) continue;
    if (unpowered && ENGINE_FIELDS.has(field) && patch[field] != null) continue;
    sync[field] = patch[field];
  }
  return sync as SharedPatch;
}

/**
 * Writes a follower's sync the way a plan PATCH writes it: an axis the
 * template switches on starts from now rather than from an origin nobody
 * meant, and once the plan has a journal the journal keeps the origin.
 */
async function syncFollower(
  fastify: FastifyInstance,
  tx: Prisma.TransactionClient,
  plan: MaintenancePlan,
  sync: SharedPatch
): Promise<void> {
  const proposed = { ...sync, ...(await originsForNewAxes(fastify, plan, sync)) };
  await lockPlan(tx, plan.id);
  const hasJournal = (await tx.maintenanceRecord.count({ where: { planId: plan.id } })) > 0;
  await tx.maintenancePlan.update({
    where: { id: plan.id },
    data: placeOrigins(proposed, hasJournal),
  });
  await recomputePlanOrigin(tx, plan.id);
}

/** Moves a template edit onto the plans still following the template's old values. */
export async function propagateToFollowers(
  fastify: FastifyInstance,
  tx: Prisma.TransactionClient,
  templateId: string,
  before: SharedPatch,
  patch: SharedPatch
): Promise<void> {
  const followers = await tx.maintenancePlan.findMany({
    where: { sourceTemplateId: templateId },
    include: { Vehicle: { select: { assetClass: true } } },
  });
  for (const { Vehicle, ...plan } of followers) {
    const sync = followerSync(plan, before, patch, Vehicle.assetClass === 'UNPOWERED');
    if (Object.keys(sync).length > 0) await syncFollower(fastify, tx, plan, sync);
  }
}
