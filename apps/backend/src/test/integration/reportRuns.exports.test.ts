/**
 * Report run history: stored rows, CSV columns and who may read a stored result.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createRun as create,
  readRun as read,
  restrictedRunMembers,
  storeSnapshot,
} from './reportRunFixture.js';
import {
  app,
  cleanupTemplates,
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

  it('returns stored rows and selected CSV column order without regenerating', async () => {
    const made = await create();
    await app.jobs.tick();
    const id = made.json().id as string;
    await storeSnapshot(id);
    const csv = await read(id, '/export?format=csv&columns=tripCount,vehicleName');
    expect(csv.statusCode).toBe(200);
    expect(csv.body.split('\n')[0]).toBe('"Trips";"Vehicle"');
    expect(csv.body).toContain('"73";"Snapshot van"');
    expect((await read(id, '/export?format=xlsx&columns=tripCount')).statusCode).toBe(200);
  });

  it('restricts stored results to the requester, unrestricted callers and scheduled template owner', async () => {
    const [requester, viewer, owner] = await restrictedRunMembers();
    const made = await create(requester);
    expect(made.statusCode).toBe(202);
    await app.jobs.tick();
    const id = made.json().id as string;
    await storeSnapshot(id);
    const restricted = await read(id, '', viewer);
    expect(restricted.statusCode).toBe(200);
    expect(restricted.json()).toMatchObject({ id, result: null, resultRestricted: true });
    expect((await read(id, '/export?format=csv', viewer)).statusCode).toBe(403);
    const list = await app.inject({
      method: 'GET',
      url: `/v1/reports/templates/${system}/runs`,
      headers: viewer,
    });
    expect(list.json().data).toContainEqual(
      expect.objectContaining({ id, result: null, resultRestricted: true })
    );
    for (const caller of [requester, headers()]) {
      const detail = await read(id, '', caller);
      expect(detail.statusCode).toBe(200);
      expect(detail.json()).toMatchObject({
        resultRestricted: false,
        result: { rows: [expect.objectContaining({ vehicleName: 'Snapshot van' })] },
      });
      expect((await read(id, '/export?format=csv', caller)).statusCode).toBe(200);
    }
    const template = await prisma.reportTemplate.create({
      data: {
        name: 'Owner access',
        organizationId: headers()['x-test-org-id'],
        createdById: owner['x-test-user-id'],
        reportType: 'OBJECTS',
        rowGroupBy: 'VEHICLE',
        config: {},
      },
    });
    await prisma.reportRun.update({ where: { id }, data: { templateId: template.id } });
    expect((await read(id, '/export?format=csv', owner)).statusCode).toBe(403);
    await prisma.reportRun.update({ where: { id }, data: { trigger: 'SCHEDULE' } });
    expect((await read(id, '', owner)).json()).toMatchObject({
      resultRestricted: false,
      result: { rows: expect.any(Array) },
    });
    expect((await read(id, '/export?format=csv', owner)).statusCode).toBe(200);
  });
});
