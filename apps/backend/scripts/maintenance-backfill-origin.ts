/**
 * Bring existing service plans onto the origin semantics without a burst.
 *
 *   npx tsx scripts/maintenance-backfill-origin.ts --org=acme              # count and preview
 *   npx tsx scripts/maintenance-backfill-origin.ts --org=acme --apply      # write it
 *   npx tsx scripts/maintenance-backfill-origin.ts --all-orgs --apply      # the deploy step
 *
 * Run it once at the deploy that ships origins, BEFORE the new code's reminder
 * scheduler gets its first tick (a minute after boot) — otherwise that tick
 * sends the burst this exists to prevent.
 *
 * Per plan, decided in `lib/maintenanceBackfill.ts`:
 *
 * - Origins. Plans written before the snapshot counted distance and engine
 *   hours from zero: a 10,000 km plan on a truck at 90,000 km read overdue by
 *   80,000. This writes the vehicle's current reading into lastServiceMeters /
 *   lastServiceSeconds, the snapshot POST /v1/maintenance/plans now takes. A
 *   vehicle with no reading is left without an origin; its first reading
 *   fills one in. Historical readings cannot be recovered — ClickHouse keeps
 *   raw telemetry for seven days — so "current" is the honest origin.
 * - Standing. A never-serviced calendar plan used to count from "now" and
 *   could never come due; it now counts from creation. The dry run compares
 *   every plan against the old semantics, so those flips are in its count too.
 * - No burst. A plan that is due or overdue once the above lands is stamped
 *   as already told (lastNotifiedStatus) and nobody is sent anything: the
 *   deploy is not when it crossed. Its next real crossing is told as usual.
 *
 * Every write is guarded on the value it read, so a service completed while
 * this runs keeps what the completion wrote, and is not counted.
 */

import type { MaintenancePlan, PrismaClient } from '@prisma/client';
import { createScriptPrismaClient } from '../prisma/client.js';
import { type BackfillStep, planBackfill, readingsByVehicle } from './lib/maintenanceBackfill.js';
import { flagValue, hasFlag, type OrganizationRow, resolveOrganization } from './lib/scriptCli.js';

const APPLY = hasFlag(process.argv, 'apply');
const ALL = hasFlag(process.argv, 'all-orgs');

const prisma = createScriptPrismaClient();

/** Writes one plan's step; true when every guarded write landed. */
async function write(db: PrismaClient, plan: MaintenancePlan, step: BackfillStep, now: Date) {
  // One axis at a time, each guarded on still being empty, so a completion
  // that landed mid-run is not overwritten with an older reading. The
  // creation snapshot takes the same value: it is what the plan falls back to
  // when its journal is emptied (services/maintenance/origin.ts).
  const { lastServiceMeters, lastServiceSeconds } = step.origins;
  let raced = false;
  if (lastServiceMeters !== undefined) {
    const { count } = await db.maintenancePlan.updateMany({
      where: { id: plan.id, lastServiceMeters: null },
      data: { lastServiceMeters, originMeters: lastServiceMeters },
    });
    raced ||= count === 0;
  }
  if (lastServiceSeconds !== undefined) {
    const { count } = await db.maintenancePlan.updateMany({
      where: { id: plan.id, lastServiceSeconds: null },
      data: { lastServiceSeconds, originSeconds: lastServiceSeconds },
    });
    raced ||= count === 0;
  }
  // The stamp was worked out from the origins just written; if the plan moved
  // under us it describes an interval that is no longer the current one.
  if (raced) return { origins: false, stamped: false };
  if (!step.stamp) return { origins: true, stamped: false };
  const { count } = await db.maintenancePlan.updateMany({
    where: {
      id: plan.id,
      lastNotifiedStatus: plan.lastNotifiedStatus,
      lastServiceAt: plan.lastServiceAt,
    },
    data: { lastNotifiedStatus: step.stamp, lastNotifiedAt: now },
  });
  return { origins: true, stamped: count > 0 };
}

async function backfill(db: PrismaClient, org: OrganizationRow) {
  console.log(`\nOrganization: ${org.name} (${org.slug})`);
  const plans = await db.maintenancePlan.findMany({
    where: { organizationId: org.id },
    include: { Vehicle: { select: { name: true, plateNumber: true, archivedAt: true } } },
  });
  const readings = readingsByVehicle(
    await db.vehicleAccumulator.findMany({
      where: { vehicleId: { in: [...new Set(plans.map((plan) => plan.vehicleId))] } },
      select: { vehicleId: true, kind: true, raw: true, offset: true },
    })
  );

  const now = new Date();
  const flips = new Map<string, number>();
  let origins = 0;
  let stamps = 0;

  for (const plan of plans) {
    const step = planBackfill(plan, readings.get(plan.vehicleId), now);
    const hasOrigins = Object.keys(step.origins).length > 0;
    if (step.before !== step.after) {
      const flip = `${step.before} → ${step.after}`;
      flips.set(flip, (flips.get(flip) ?? 0) + 1);
    }
    if (!hasOrigins && !step.stamp) continue;

    const vehicle = plan.Vehicle.name || plan.Vehicle.plateNumber;
    console.log(
      `  ${APPLY ? 'UPDATE' : 'would update'} ${plan.name} on ${vehicle}: ` +
        `meters=${step.origins.lastServiceMeters ?? '—'}, ` +
        `seconds=${step.origins.lastServiceSeconds ?? '—'}, ` +
        `told=${step.stamp ?? '—'} (standing ${step.before} → ${step.after})`
    );

    // Counted from what was written, not from what was planned: a dry run
    // counts the plan, an apply counts the rows that actually changed.
    const done = APPLY
      ? await write(db, plan, step, now)
      : { origins: true, stamped: step.stamp !== null };
    if (hasOrigins && done.origins) origins += 1;
    if (done.stamped) stamps += 1;
  }

  const verb = APPLY ? 'Updated' : 'Would update';
  const changed = [...flips.values()].reduce((total, count) => total + count, 0);
  console.log(`  Plans: ${plans.length}`);
  console.log(`  ${verb} origins on ${origins} plans`);
  console.log(`  ${verb} ${stamps} already-due plans as told (nothing is sent)`);
  console.log(`  Plans whose standing changes against the old semantics: ${changed}`);
  for (const [flip, count] of flips) console.log(`    ${flip}: ${count}`);
}

async function main() {
  if (!APPLY) console.log('Dry run — add --apply to write.');
  // --all-orgs is for the deploy step, which is one run over every tenant;
  // otherwise the tenant is named, as in every other script here.
  const orgs = ALL
    ? await prisma.organization.findMany({
        select: { id: true, slug: true, name: true },
        orderBy: { slug: 'asc' },
      })
    : [await resolveOrganization(prisma, flagValue(process.argv, 'org'))];
  for (const org of orgs) await backfill(prisma, org);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
