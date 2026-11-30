import type { PrismaClient } from '@prisma/client';
import {
  OFFLINE_THRESHOLD_KEY,
  parseOfflineThresholdMinutes,
  resolveDefaultOfflineThresholdMinutes,
} from '../settings.js';
import { getOfflineThresholdMs } from '../vehicleStatus.js';

/**
 * The offline threshold of every organisation in one read, in milliseconds.
 *
 * The same setting key, parse and fallback `getOfflineThresholdMinutes` uses
 * for the read path, so the map and the scheduled evaluation agree on when a
 * vehicle is offline; read as one `IN` over the organisations rather than one cached
 * lookup per organisation, because the evaluation runs fleet-wide every tick.
 */
export async function loadOfflineThresholdsMs(
  prisma: Pick<PrismaClient, 'orgSetting'>,
  organizationIds: string[]
): Promise<Map<string, number>> {
  const thresholds = new Map<string, number>();
  if (organizationIds.length === 0) return thresholds;

  const rows = await prisma.orgSetting.findMany({
    where: { organizationId: { in: organizationIds }, key: OFFLINE_THRESHOLD_KEY },
    select: { organizationId: true, value: true },
  });
  const stored = new Map(rows.map((row) => [row.organizationId, row.value]));

  const fallback = resolveDefaultOfflineThresholdMinutes();
  for (const organizationId of organizationIds) {
    const minutes = parseOfflineThresholdMinutes(stored.get(organizationId), fallback);
    thresholds.set(organizationId, getOfflineThresholdMs(minutes));
  }
  return thresholds;
}
