import type { Prisma } from '@prisma/client';
import {
  localAttachmentStorage,
  putJsonGz,
  readJsonGz,
  removeObjects,
  reportResultKey,
} from '../../storage/index.js';
import type { Report } from '../types.js';
import { storedReport } from './serialization.js';

/**
 * A run's result lives in object storage, gzipped, and the row keeps the key
 * and a summary small enough for a list. Writing it before the row says it
 * succeeded means a failure leaves an orphan object, never a row that points
 * at nothing.
 */
export async function saveRunResult(organizationId: string, runId: string, report: Report) {
  const resultStorageKey = reportResultKey(organizationId, runId);
  await putJsonGz(localAttachmentStorage(), resultStorageKey, report);
  const summary = {
    type: report.type,
    rowCount: report.rows.length,
    generatedAt: report.generatedAt.toISOString(),
  } satisfies Prisma.InputJsonObject;
  return { resultStorageKey, summary };
}

/** The stored report, with its dates restored; null when the object has gone. */
export async function loadRunResult(resultStorageKey: string | null): Promise<Report | null> {
  if (!resultStorageKey) return null;
  const stored = await readJsonGz(localAttachmentStorage(), resultStorageKey);
  return stored ? storedReport(stored as Prisma.JsonValue) : null;
}

export function removeRunResults(keys: ReadonlyArray<string | null>) {
  return removeObjects(localAttachmentStorage(), keys);
}
