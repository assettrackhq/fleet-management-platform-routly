import { JobKind } from '@prisma/client';
import { expect, it } from 'vitest';
import { sweepJobs } from '../../services/jobs/sweeper.js';
import { localAttachmentStorage } from '../../services/storage/index.js';
import {
  alice,
  aliceId,
  app,
  bob,
  bobId,
  create,
  describeIntegration,
  generateBody,
  orgId,
  period,
  prisma,
  read,
  registerFixtures,
} from './jobs.fixture.js';

describeIntegration('Jobs', () => {
  registerFixtures();

  it('queues a report, runs it and serves the JSON result', async () => {
    const created = await create(generateBody);
    expect(created.statusCode).toBe(202);
    const job = created.json();
    expect(job).toMatchObject({ kind: 'report.generate', status: 'QUEUED', resultUrl: null });
    expect(created.headers.location).toBe(`jobs/${job.id}`);
    expect(job.input).toMatchObject({ reportType: 'OBJECTS', ...period });

    const early = await read(`/v1/jobs/${job.id}/result`);
    expect(early.statusCode).toBe(409);

    await app.jobs.tick();

    const done = (await read(`/v1/jobs/${job.id}`)).json();
    expect(done.status).toBe('SUCCEEDED');
    expect(done.startedAt).not.toBeNull();
    expect(done.result).toMatchObject({ reportType: 'OBJECTS', rows: expect.any(Array) });
    expect(new Date(done.expiresAt).getTime()).toBeGreaterThan(new Date(done.finishedAt).getTime());

    const result = await read(`/v1/jobs/${job.id}/result`);
    expect(result.statusCode).toBe(200);
    expect(result.json()).toEqual(done.result);
  });

  it('queues an export and serves the file', async () => {
    const created = await create({
      kind: 'report.export',
      input: { ...generateBody.input, format: 'csv' },
    });
    const { id } = created.json();
    await app.jobs.tick();

    const file = await read(`/v1/jobs/${id}/result`);
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toContain('text/csv');
    expect(file.headers['content-disposition']).toMatch(/attachment; filename="report-objects-/);
    expect(file.body).toContain('"Vehicle"');
  });

  it('keeps the export in object storage and removes it with the expired job', async () => {
    const { id } = (
      await create({ kind: 'report.export', input: { ...generateBody.input, format: 'csv' } })
    ).json();
    await app.jobs.tick();

    const stored = await prisma.job.findUniqueOrThrow({ where: { id } });
    expect(stored.storageKey).toMatch(new RegExp(`^org/${orgId}/jobs/${id}\\.csv$`));
    const storage = localAttachmentStorage();
    expect(await storage.open(stored.storageKey as string)).not.toBeNull();

    await prisma.job.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await sweepJobs(prisma);

    expect(await prisma.job.findUnique({ where: { id } })).toBeNull();
    expect(await storage.open(stored.storageKey as string)).toBeNull();
  });

  it('validates input with the synchronous endpoint schema', async () => {
    const response = await create({
      kind: 'report.generate',
      input: { ...generateBody.input, to: '2025-01-01T00:00:00.000Z' },
    });

    expect(response.statusCode).toBe(400);
    expect(await prisma.job.count({ where: { organizationId: orgId, createdById: aliceId } })).toBe(
      2
    );
  });

  it('keeps every job private to its creator', async () => {
    const { id } = (await create(generateBody)).json();

    expect((await read(`/v1/jobs/${id}`, bob())).statusCode).toBe(404);
    expect((await read(`/v1/jobs/${id}/result`, bob())).statusCode).toBe(404);
    expect((await read('/v1/jobs', bob())).json().data).toHaveLength(0);

    const mine = (await read('/v1/jobs?limit=2')).json();
    expect(mine.pagination).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });
    expect(mine.data[0].id).toBe(id);
    expect(mine.data[0].result).toBeUndefined();
  });

  it('audits the creation', async () => {
    const { id } = (await create(generateBody)).json();
    // The audit insert is fire-and-forget; give it a moment.
    let row = null;
    for (let i = 0; i < 20 && !row; i++) {
      row = await prisma.auditLog.findFirst({ where: { action: 'job.created', targetId: id } });
      if (!row) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(row).toMatchObject({
      actorId: aliceId,
      organizationId: orgId,
      targetName: 'report.generate',
    });
  });

  it('audits the run as the synchronous endpoint would, as the person who asked', async () => {
    const { id } = (await create(generateBody)).json();
    // Oldest first, two at a time: earlier tests left jobs queued ahead of it.
    for (let i = 0; i < 5 && (await read(`/v1/jobs/${id}`)).json().status !== 'SUCCEEDED'; i++) {
      await app.jobs.tick();
    }

    let row = null;
    for (let i = 0; i < 20 && !row; i++) {
      row = await prisma.auditLog.findFirst({
        where: { action: 'report.generated', organizationId: orgId, actorId: aliceId },
      });
      if (!row) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(row).toMatchObject({ targetType: 'report', targetId: 'OBJECTS', result: 'success' });
    expect((await read(`/v1/jobs/${id}`)).json().status).toBe('SUCCEEDED');
  });

  it('replays a retried creation with the same Idempotency-Key', async () => {
    const headers = { ...alice(), 'idempotency-key': `jobs-${Date.now()}` };
    const first = await create(generateBody, headers);
    const retry = await create(generateBody, headers);

    expect(retry.statusCode).toBe(202);
    expect(retry.headers['idempotent-replayed']).toBe('true');
    expect(retry.json().id).toBe(first.json().id);
  });

  it('sweeps expired jobs and fails abandoned ones', async () => {
    const expired = (await create(generateBody)).json();
    const stuck = (await create(generateBody)).json();
    await prisma.job.update({
      where: { id: expired.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await prisma.job.update({
      where: { id: stuck.id },
      data: { status: 'RUNNING', startedAt: new Date(Date.now() - 20 * 60 * 1000) },
    });

    const summary = await app.jobs.sweep();
    expect(summary.expired).toBeGreaterThanOrEqual(1);
    expect(summary.abandoned).toBeGreaterThanOrEqual(1);

    expect((await read(`/v1/jobs/${expired.id}`)).statusCode).toBe(404);
    const failed = (await read(`/v1/jobs/${stuck.id}`)).json();
    expect(failed.status).toBe('FAILED');
    expect(failed.error).toMatchObject({ status: 500, errorCode: 'JOB_ABANDONED' });
    expect((await read(`/v1/jobs/${stuck.id}/result`)).statusCode).toBe(409);
  });

  it('refuses a job beyond the organization ceiling with 429 and Retry-After', async () => {
    const { MAX_ACTIVE_JOBS_PER_ORG } = await import('../../services/jobs/index.js');
    const active = await prisma.job.count({
      where: { organizationId: orgId, status: { in: ['QUEUED', 'RUNNING'] } },
    });
    const filler = Array.from({ length: MAX_ACTIVE_JOBS_PER_ORG - active }, () => ({
      organizationId: orgId,
      createdById: bobId,
      kind: JobKind.report_generate,
      input: {},
      expiresAt: new Date(Date.now() + 60_000),
    }));
    await prisma.job.createMany({ data: filler });

    const refused = await create(generateBody);
    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe('30');
    expect(refused.json()).toMatchObject({ status: 429, errorCode: 'TOO_MANY_ACTIVE_JOBS' });

    // The ceiling is the organization's, not the person's.
    expect((await create(generateBody, bob())).statusCode).toBe(429);
    await prisma.job.deleteMany({ where: { organizationId: orgId, createdById: bobId } });
    expect((await create(generateBody)).statusCode).toBe(202);
  });
});
