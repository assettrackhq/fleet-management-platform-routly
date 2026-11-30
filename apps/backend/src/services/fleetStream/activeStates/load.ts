import type { PrismaClient } from '@prisma/client';
import { parseDisplayConfig, resolveStateMode } from '@routly/shared';
import { applyDisplayOverrides, loadDisplayOverrides } from '../../events/displayOverride.js';
import type { StateDisplay } from './types.js';

/**
 * Ids per round trip, the bound every fleet-wide lookup here uses — the same
 * one `services/drivers/currentDrivers.ts` and the list's telemetry reads use.
 *
 * Prisma puts every id of an `IN (...)` into the query as its own bind
 * parameter and Postgres stops at 65535, so an unbounded lookup over a large
 * fleet is not the slow query — it is the one that throws.
 */
const ID_BATCH = 500;

export async function inIdBatches(
  ids: string[],
  load: (batch: string[]) => Promise<void>
): Promise<void> {
  for (let offset = 0; offset < ids.length; offset += ID_BATCH) {
    await load(ids.slice(offset, offset + ID_BATCH));
  }
}

/**
 * Active, visible display settings for every event type, keyed by slug, as
 * one organization sees them: its overrides merged over the system defaults.
 */
export async function loadStateDisplays(
  prisma: Pick<PrismaClient, 'eventTypeConfig' | 'eventTypeDisplayOverride'>,
  organizationId: string
): Promise<Map<string, StateDisplay>> {
  const displays = new Map<string, StateDisplay>();
  const [rows, overrides] = await Promise.all([
    prisma.eventTypeConfig.findMany({
      where: { isActive: true },
      select: {
        id: true,
        isSystem: true,
        slug: true,
        name: true,
        triggerType: true,
        stateMode: true,
        displayConfig: true,
      },
    }),
    loadDisplayOverrides(prisma, organizationId),
  ]);
  for (const row of applyDisplayOverrides(rows, overrides)) {
    displays.set(row.slug, {
      slug: row.slug,
      name: row.name,
      stateMode: resolveStateMode(row.triggerType, row.stateMode),
      display: parseDisplayConfig(row.displayConfig),
    });
  }
  return displays;
}

export interface OpenStateRow {
  vehicleId: string;
  type: string;
  begin: Date;
}

/** Open intervals for a set of vehicles, over the partial open-interval index. */
export async function loadOpenStates(
  prisma: PrismaClient,
  vehicleIds: string[]
): Promise<OpenStateRow[]> {
  const rows: OpenStateRow[] = [];
  await inIdBatches(vehicleIds, async (batch) => {
    rows.push(
      ...(await prisma.activity.findMany({
        where: { vehicleId: { in: batch }, end: null },
        select: { vehicleId: true, type: true, begin: true },
      }))
    );
  });
  return rows;
}
