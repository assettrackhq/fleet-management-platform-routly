import { JobKind } from '@prisma/client';

/** Prisma identifiers cannot contain dots; database and API values retain them. */
export const JOB_KIND_WIRE = {
  [JobKind.report_generate]: 'report.generate',
  [JobKind.report_export]: 'report.export',
  [JobKind.report_run]: 'report.run',
} as const satisfies Record<JobKind, string>;

export type ApiJobKind = (typeof JOB_KIND_WIRE)[JobKind];

export const JOB_KIND_DB = Object.fromEntries(
  Object.entries(JOB_KIND_WIRE).map(([stored, wire]) => [wire, stored])
) as Record<ApiJobKind, JobKind>;
