/**
 * Report run history: manual and scheduled runs, foreign runs and expired payloads.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sweepJobs } from '../../services/jobs/sweeper.js';
import { localAttachmentStorage } from '../../services/storage/index.js';
import { createRun as create, period, readRun as read, scheduledRun } from './reportRunFixture.js';
import {
  app,
  cleanupTemplates,
  foreign,
  headers,
  prisma,
  setupTemplates,
  system,
} from './reportTemplateFixture.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
const integration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

integration('Report run history', () => {
  beforeAll(setupTemplates);
  afterAll(cleanupTemplates);

  it('queues a manual system-template run, persists its result, and exposes it on the timeline', async () => {
    const created = await create();
    expect(created.statusCode).toBe(202);
    expect(created.json()).toMatchObject({
      trigger: 'MANUAL',
      status: 'QUEUED',
      parameters: period,
    });
    await app.jobs.tick();
    const run = (await read(created.json().id)).json();
    expect(run).toMatchObject({
      status: 'SUCCEEDED',
      rowCount: 0,
      result: { reportType: 'OBJECTS', rows: [] },
    });
    const timeline = await app.inject({
      method: 'GET',
      url: `/v1/records/report-template/${system}/timeline?kind=runs`,
      headers: headers(),
    });
    expect(timeline.json().data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          runId: run.id,
          trigger: 'MANUAL',
          status: 'SUCCEEDED',
          durationMs: expect.any(Number),
        }),
      ])
    );
  });

  it('hides foreign runs and refuses foreign template execution', async () => {
    const saved = await prisma.reportTemplate.findUniqueOrThrow({ where: { id: foreign } });
    const run = await prisma.reportRun.create({
      data: {
        organizationId: saved.organizationId!,
        templateId: foreign,
        templateName: saved.name,
        trigger: 'MANUAL',
        parameters: period,
      },
    });
    expect((await read(run.id)).statusCode).toBe(404);
    expect((await read(run.id, '/export?format=csv')).statusCode).toBe(404);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/v1/reports/templates/${foreign}/runs`,
          headers: headers(),
          payload: period,
        })
      ).statusCode
    ).toBe(404);
  });

  it('expires payloads with 410 exports while keeping run metadata and deliveries', async () => {
    const made = await create();
    await app.jobs.tick();
    const id = made.json().id as string;
    await prisma.reportRun.update({
      where: { id },
      data: {
        resultExpiresAt: new Date(Date.now() - 1000),
        deliveries: {
          create: {
            organizationId: headers()['x-test-org-id'],
            recipient: 'ops@example.com',
            status: 'SENT',
            sentAt: new Date(),
          },
        },
      },
    });
    expect((await read(id, '/export?format=csv')).statusCode).toBe(410);
    expect((await read(id)).json()).toMatchObject({ result: null, resultExpired: true });
    const key = (await prisma.reportRun.findUniqueOrThrow({ where: { id } })).resultStorageKey;
    await sweepJobs(prisma);
    expect(await localAttachmentStorage().open(key as string)).toBeNull();
    expect(
      await prisma.reportRun.findUniqueOrThrow({ where: { id }, include: { deliveries: true } })
    ).toMatchObject({
      status: 'SUCCEEDED',
      resultStorageKey: null,
      deliveries: [expect.objectContaining({ recipient: 'ops@example.com' })],
    });
  });

  it('records scheduled generation and individual delivery receipts and preserves a deleted template snapshot', async () => {
    const run = await scheduledRun();
    expect(run).toMatchObject({ trigger: 'SCHEDULE', status: 'SUCCEEDED', rowCount: 0 });
    expect(run.deliveries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          recipient: 'ok@example.com',
          status: 'SENT',
          sentAt: expect.any(Date),
        }),
        expect.objectContaining({
          recipient: 'bad@example.com',
          status: 'FAILED',
          error: 'Mailbox full',
          sentAt: null,
        }),
      ])
    );
    await prisma.reportTemplate.delete({ where: { id: run.templateId! } });
    expect((await read(run.id)).json()).toMatchObject({
      templateId: null,
      templateName: 'Scheduled',
    });
  });
});
