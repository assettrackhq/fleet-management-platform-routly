import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { AppError } from '../../plugins/errorHandler.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  JOB_RETENTION_MS,
  MAX_ACTIVE_JOBS_PER_ORG,
  prepareJob,
  toApiJob,
} from '../../services/jobs/index.js';
import {
  countActiveJobs,
  findOwnJob,
  findOwnJobResult,
  insertJob,
  listOwnJobs,
} from '../../services/jobs/store.js';
import { JOB_KIND_DB, JOB_KIND_WIRE } from '../../services/jobs/values.js';
import { localAttachmentStorage } from '../../services/storage/index.js';
import { conflict, notFound, unauthorized } from '../../utils/httpErrors.js';
import { createJobSchema, jobIdParam, listJobsQuery } from './schemas.js';

type Handler = (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;

/**
 * Whose jobs a request may see: the caller's own, in their organisation.
 *
 * A job runs with its creator's access, so its result is theirs; sharing it
 * with a colleague would hand over a report filtered by someone else's grants.
 * An API key acts as the person who made it and sees that person's jobs.
 */
function ownerOf(request: FastifyRequest) {
  const organizationId = requireOrganizationId(request);
  const userId = request.userId;
  if (!userId) unauthorized('A job belongs to a user; this request has none');
  return { organizationId, createdById: userId };
}

export function createJob(fastify: FastifyInstance): Handler {
  return async (request, reply) => {
    const body = createJobSchema.parse(request.body);
    const owner = ownerOf(request);

    // Checked before the access check, so a full queue costs one count.
    // note: count-then-insert, not a lock — two requests racing for the last
    // slot can both get it. The ceiling is about fairness, not an invariant.
    const active = await countActiveJobs(fastify, owner.organizationId);
    if (active >= MAX_ACTIVE_JOBS_PER_ORG) {
      reply.header('retry-after', '30');
      throw new AppError(
        429,
        'TOO_MANY_ACTIVE_JOBS',
        `Your organization already has ${MAX_ACTIVE_JOBS_PER_ORG} jobs queued or running. Wait for one to finish, then retry.`
      );
    }

    // Validation and access are decided now, as the caller, not by the worker.
    const input = await prepareJob(fastify, request, body);

    const job = await insertJob(fastify, {
      ...owner,
      apiKeyId: request.apiKeyId ?? null,
      kind: JOB_KIND_DB[body.kind],
      input,
      // Replaced with finishedAt + 24 h when it finishes; this bounds a job
      // that is never picked up.
      expiresAt: new Date(Date.now() + JOB_RETENTION_MS),
    });

    auditLog(fastify, {
      action: AuditAction.JOB_CREATED,
      actor: buildAuditActor(request),
      target: { type: 'job', id: job.id, name: JOB_KIND_WIRE[job.kind] },
      result: 'success',
    });

    fastify.jobs.wake();
    // Relative to the request URL (RFC 3986 §5.2), so it resolves to
    // /v1/jobs/{id} direct and /api/v1/jobs/{id} behind nginx alike.
    return reply.code(202).header('location', `jobs/${job.id}`).send(toApiJob(job));
  };
}

export function listJobs(fastify: FastifyInstance): Handler {
  return async (request) => {
    const { page, limit, status, kind } = listJobsQuery.parse(request.query);
    const where = {
      ...ownerOf(request),
      ...(status && { status }),
      ...(kind && { kind: JOB_KIND_DB[kind] }),
    };

    const { jobs, total } = await listOwnJobs(fastify, where, page, limit);

    return {
      data: jobs.map(toApiJob),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  };
}

export function getJob(fastify: FastifyInstance): Handler {
  return async (request) => {
    const { id } = jobIdParam.parse(request.params);
    const job = await findOwnJob(fastify, id, ownerOf(request));
    if (!job) notFound('Job not found');
    return toApiJob(job);
  };
}

export function getJobResult(fastify: FastifyInstance): Handler {
  return async (request, reply) => {
    const { id } = jobIdParam.parse(request.params);
    const job = await findOwnJobResult(fastify, id, ownerOf(request));
    if (!job) notFound('Job not found');

    if (job.status === 'FAILED') {
      conflict('The job failed; its error is on GET /v1/jobs/{id}. Create a new job to retry.');
    }
    if (job.status !== 'SUCCEEDED') {
      reply.header('retry-after', '2');
      conflict(`The job is ${job.status}; poll GET /v1/jobs/{id} until it has SUCCEEDED.`);
    }

    if (job.storageKey) {
      const stored = await localAttachmentStorage().open(job.storageKey);
      if (!stored) notFound('The job file is no longer available');
      return reply
        .header('content-type', job.contentType ?? 'application/octet-stream')
        .header('content-length', stored.sizeBytes)
        .header('content-disposition', `attachment; filename="${job.fileName ?? 'result'}"`)
        .send(stored.stream);
    }
    return reply.send(job.result);
  };
}
