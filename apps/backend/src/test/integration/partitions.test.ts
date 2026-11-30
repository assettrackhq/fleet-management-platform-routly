/**
 * Time partitioning (#492), against a real database: a row lands in the
 * partition of its month, a row that arrived before its partition existed is
 * moved in when it is created, and retention drops a whole expired partition.
 * Runs on `audit_log`, which needs no parent rows; the other three tables are
 * partitioned the same way.
 */

import type { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../lib/prismaClient.js';
import {
  dropExpiredPartitions,
  ensurePartitions,
  listPartitions,
} from '../../services/partitions.js';

process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

// Years from now, so no real partition or row is in the way.
const TAG = 'partitions-itest';
let prisma: PrismaClient;

const insert = (createdAt: string) =>
  prisma.auditLog.create({
    data: { action: TAG, result: 'success', createdAt: new Date(createdAt) },
  });

async function partitionOf(createdAt: string) {
  const [row] = await prisma.$queryRaw<Array<{ part: string }>>`
    SELECT tableoid::regclass::text AS part FROM audit_log
    WHERE action = ${TAG} AND created_at = ${new Date(createdAt)}::timestamptz`;
  return row?.part;
}

describeIntegration('Time partitions', () => {
  beforeAll(() => {
    prisma = createPrismaClient();
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { action: TAG } });
    const far = new Date('2030-01-01T00:00:00Z');
    for (const partition of await listPartitions(prisma, 'audit_log')) {
      if (partition.from >= far)
        await dropExpiredPartitions(prisma, 'audit_log', partition.to, partition.from);
    }
    await prisma.$disconnect();
  });

  it('creates the previous, current and two coming periods once', async () => {
    const made = await ensurePartitions(prisma, new Date('2031-05-15T12:00:00Z'));
    expect(made).toContain('audit_log_203104');
    expect(made).toContain('audit_log_203107');
    expect(made).toContain('telemetry_20310514');
    expect(await ensurePartitions(prisma, new Date('2031-05-15T12:00:00Z'))).toEqual([]);
  });

  it('puts a row in the partition of its month, across the boundary', async () => {
    await insert('2031-05-31T23:59:59.999Z');
    await insert('2031-06-01T00:00:00.000Z');

    expect(await partitionOf('2031-05-31T23:59:59.999Z')).toBe('part.audit_log_203105');
    expect(await partitionOf('2031-06-01T00:00:00.000Z')).toBe('part.audit_log_203106');
  });

  it('moves a row stored before its partition existed into it', async () => {
    await insert('2032-01-10T08:00:00Z');
    expect(await partitionOf('2032-01-10T08:00:00Z')).toBe('part.audit_log_default');

    await ensurePartitions(prisma, new Date('2031-12-20T00:00:00Z'));

    expect(await partitionOf('2032-01-10T08:00:00Z')).toBe('part.audit_log_203201');
  });

  it('drops whole expired partitions and leaves the rest', async () => {
    const rows = await dropExpiredPartitions(
      prisma,
      'audit_log',
      new Date('2031-06-01T00:00:00Z'),
      new Date('2031-01-01T00:00:00Z')
    );

    expect(rows).toBe(1);
    const names = (await listPartitions(prisma, 'audit_log')).map((p) => p.name);
    expect(names).not.toContain('audit_log_203105');
    expect(names).toContain('audit_log_203106');
    expect(await partitionOf('2031-05-31T23:59:59.999Z')).toBeUndefined();
    expect(await partitionOf('2031-06-01T00:00:00.000Z')).toBe('part.audit_log_203106');
  });
});
