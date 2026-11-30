import type { Prisma } from '@prisma/client';
import { toApiReport } from '../apiReport.js';
import type { Report } from '../types.js';

export const includeRunDetails = {
  deliveries: true,
  requestedBy: { select: { name: true, email: true } },
} as const;

/** Restore only known date fields, leaving date-like user data as strings. */
export function storedReport(result: Prisma.JsonValue): Report {
  const report = structuredClone(result) as unknown as Report;
  report.generatedAt = new Date(report.generatedAt);
  report.config.from = new Date(report.config.from);
  report.config.to = new Date(report.config.to);
  if (report.type === 'EVENTS' || report.type === 'VIOLATIONS') {
    for (const row of report.rows) {
      row.timestamp = new Date(row.timestamp);
      if ('endTimestamp' in row && row.endTimestamp) row.endTimestamp = new Date(row.endTimestamp);
    }
  }
  return report;
}

/**
 * The run as the API shows it. `report` is the stored result, already read
 * from storage by a caller that wants it in the answer; lists pass none.
 */
export function serializeRun(
  {
    resultStorageKey: _key,
    summary: _summary,
    ...row
  }: Prisma.ReportRunGetPayload<{
    include: typeof includeRunDetails;
  }>,
  report: Report | null = null,
  resultRestricted = false
) {
  const resultExpired = !!row.resultExpiresAt && row.resultExpiresAt.getTime() <= Date.now();
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt?.toISOString() ?? null,
    finishedAt: row.finishedAt?.toISOString() ?? null,
    resultExpiresAt: row.resultExpiresAt?.toISOString() ?? null,
    resultExpired,
    resultRestricted,
    result: report && !resultRestricted && !resultExpired ? toApiReport(report) : null,
    deliveries: row.deliveries.map((delivery) => ({
      ...delivery,
      sentAt: delivery.sentAt?.toISOString() ?? null,
    })),
  };
}
