import { type Job, JobKind, type Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { AuditAction, type AuditLog, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { BusinessEvent, businessLog } from '../../lib/logger/business.js';
import { toApiReport } from '../reports/apiReport.js';
import type { exportReportSchema, generateReportSchema } from '../reports/apiSchemas.js';
import { applyReportRbac } from '../reports/rbac.js';
import {
  buildReportConfig,
  type ReportScope,
  renderReportFile,
  runReport,
} from '../reports/request.js';
import { executeReportRun } from '../reports/runs/index.js';
import { JOB_KIND_WIRE } from './values.js';

/**
 * What each kind of job does, at the two moments that matter.
 *
 * `prepare` runs inside `POST /v1/jobs`, as the caller: the same access check
 * the synchronous endpoint applies, decided once with the identity that asked.
 * Its answer is what gets stored, so the runner — which has no request and no
 * session — never has to reconstruct who was allowed to see what.
 *
 * `run` runs later in the worker and produces the result the synchronous
 * endpoint would have answered with: the JSON report, or the file.
 */

export type CreateJobBody =
  | { kind: typeof JOB_KIND_WIRE.report_generate; input: z.infer<typeof generateReportSchema> }
  | { kind: typeof JOB_KIND_WIRE.report_export; input: z.infer<typeof exportReportSchema> };

/**
 * `Job.input` for both report kinds: the body as validated, its checked scope,
 * and who asked, for the audit record the run writes. Only `request` is ever
 * shown back to a client (`jobRequestBody`).
 */
interface StoredReportInput {
  request: z.infer<typeof exportReportSchema> | z.infer<typeof generateReportSchema>;
  scope: ReportScope;
  /** Absent on jobs queued before it was stored; see `actorOf`. */
  actor?: AuditLog['actor'];
}

export interface JobOutcome {
  result?: Prisma.InputJsonValue;
  file?: { content: Uint8Array<ArrayBuffer>; fileName: string; contentType: string };
}

export async function prepareJob(
  fastify: FastifyInstance,
  request: FastifyRequest,
  body: CreateJobBody
): Promise<Prisma.InputJsonValue> {
  const scope = await applyReportRbac(fastify, request, {
    vehicleIds: body.input.vehicleIds,
    groupIds: body.input.groupIds,
  });
  const stored: StoredReportInput = { request: body.input, scope, actor: buildAuditActor(request) };
  return stored as unknown as Prisma.InputJsonValue;
}

/** The body the job was created with, as clients see it again. */
export function jobRequestBody(job: Pick<Job, 'input'>): unknown {
  return (job.input as unknown as StoredReportInput | null)?.request ?? null;
}

/** Who the run is recorded against: as stored when the job was created, else its columns. */
function actorOf(job: Job, stored: StoredReportInput): AuditLog['actor'] {
  return (
    stored.actor ?? {
      userId: job.createdById,
      organizationId: job.organizationId,
      actorType: job.apiKeyId ? 'API_KEY' : 'USER',
      apiKeyId: job.apiKeyId ?? undefined,
      ip: 'unknown',
      userAgent: 'unknown',
    }
  );
}

export async function runJob(fastify: FastifyInstance, job: Job): Promise<JobOutcome> {
  if (job.kind === JobKind.report_run) return executeReportRun(fastify, job);
  // Written by `prepareJob` above, from input its schema had already accepted.
  const stored = job.input as unknown as StoredReportInput;
  const { request: data, scope } = stored;
  const config = await buildReportConfig(
    fastify.prisma,
    data,
    scope,
    job.organizationId,
    job.createdById
  );
  const report = await runReport(fastify, config, `job.${JOB_KIND_WIRE[job.kind]}`);

  // The same two records the synchronous endpoints write, so a report run as a
  // job is as visible in the audit log as one run directly.
  const format = 'format' in data ? data.format : undefined;
  businessLog(fastify, {
    event: BusinessEvent.REPORT_GENERATED,
    organizationId: job.organizationId,
    data: { reportType: config.reportType, rowGroupBy: config.rowGroupBy, format, jobId: job.id },
  });
  auditLog(fastify, {
    action:
      job.kind === JobKind.report_export
        ? AuditAction.REPORT_EXPORTED
        : AuditAction.REPORT_GENERATED,
    actor: actorOf(job, stored),
    target: { type: 'report', id: config.reportType },
    jobId: job.id,
    result: 'success',
  });

  if (job.kind === JobKind.report_generate) {
    return { result: toApiReport(report) as unknown as Prisma.InputJsonValue };
  }
  if (job.kind === JobKind.report_export) {
    const file = await renderReportFile(fastify, report, {
      format: format ?? 'xlsx',
      columns: data.columns,
      organizationId: job.organizationId,
    });
    const content =
      typeof file.content === 'string' ? Buffer.from(file.content, 'utf8') : file.content;
    return {
      file: {
        content: new Uint8Array(content),
        fileName: file.fileName,
        contentType: file.contentType,
      },
    };
  }
  throw new Error(`Unknown job kind: ${job.kind}`);
}
