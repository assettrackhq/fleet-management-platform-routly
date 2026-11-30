import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { JOB_DETAIL_SELECT, JOB_SUMMARY_SELECT } from './serialize.js';

/** Whose jobs a request touches: the creator's own, inside their organisation. */
export interface JobOwner {
  organizationId: string;
  createdById: string;
}

export function countActiveJobs(fastify: FastifyInstance, organizationId: string) {
  return fastify.prisma.job.count({
    where: { organizationId, status: { in: ['QUEUED', 'RUNNING'] } },
  });
}

export function insertJob(fastify: FastifyInstance, data: Prisma.JobUncheckedCreateInput) {
  return fastify.prisma.job.create({ data, select: JOB_SUMMARY_SELECT });
}

export async function listOwnJobs(
  fastify: FastifyInstance,
  where: Prisma.JobWhereInput,
  page: number,
  limit: number
) {
  const [jobs, total] = await Promise.all([
    fastify.prisma.job.findMany({
      where,
      select: JOB_SUMMARY_SELECT,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    fastify.prisma.job.count({ where }),
  ]);
  return { jobs, total };
}

export function findOwnJob(fastify: FastifyInstance, id: string, owner: JobOwner) {
  return fastify.prisma.job.findFirst({ where: { id, ...owner }, select: JOB_DETAIL_SELECT });
}

export function findOwnJobResult(fastify: FastifyInstance, id: string, owner: JobOwner) {
  return fastify.prisma.job.findFirst({
    where: { id, ...owner },
    select: { status: true, result: true, storageKey: true, fileName: true, contentType: true },
  });
}
