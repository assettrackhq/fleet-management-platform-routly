import type { PrismaClient } from '@prisma/client';
import { config } from '../../../config/env.js';
import { readSetting } from '../../settingsStore.js';
import { removeRunResults } from './resultStore.js';

const DAY_MS = 86_400_000;
/** Matches org-scoped settings elsewhere; fallback can be set by deployment. */
export async function resultExpiry(prisma: PrismaClient, organizationId: string, at = new Date()) {
  const stored = await readSetting(prisma, 'reports:resultRetentionDays', organizationId);
  const candidate = stored ?? config.REPORT_RESULT_RETENTION_DAYS;
  const days =
    typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0
      ? Math.ceil(candidate)
      : 7;
  return new Date(at.getTime() + days * DAY_MS);
}

/**
 * Metadata and deliveries are permanent. Only expired payloads go: the object
 * first, then the key, so a failed removal leaves the row pointing at a file
 * the next sweep tries again rather than an orphan nobody knows about.
 */
export async function sweepReportResults(prisma: PrismaClient, now = new Date()) {
  const due = await prisma.reportRun.findMany({
    where: { resultExpiresAt: { lte: now }, resultStorageKey: { not: null } },
    select: { id: true, resultStorageKey: true },
  });
  if (due.length === 0) return { count: 0 };
  await removeRunResults(due.map((run) => run.resultStorageKey));
  return prisma.reportRun.updateMany({
    where: { id: { in: due.map((run) => run.id) } },
    data: { resultStorageKey: null },
  });
}
