import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { templateAccessCases } from './reportTemplateAccessCases.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
const integration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

import {
  app,
  cleanupTemplates,
  config,
  foreign,
  headers,
  org,
  prisma,
  setupTemplates,
  system,
  user,
} from './reportTemplateFixture.js';

integration('Report templates', () => {
  beforeAll(setupTemplates);
  afterAll(cleanupTemplates);
  templateAccessCases();

  it('creates, reads, updates with an audit trail, notes, and deletes an owned template', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/v1/reports/templates',
      headers: headers(),
      payload: {
        name: 'Fleet',
        reportType: 'OBJECTS',
        rowGroupBy: 'VEHICLE',
        config,
        schedule: 'weekly:1:06:00',
        recipients: ['ops@example.com'],
      },
    });
    expect(created.statusCode).toBe(201);
    const row = created.json();
    expect(row.owner).toEqual({ name: 'Template owner', email: 'template@test.com' });
    expect(row).toMatchObject({ canEdit: true, canChangeDelivery: true });
    expect(row.createdById).toBeUndefined();
    expect(row.config.metrics).toEqual(['tripCount']);
    const url = `/v1/reports/templates/${row.id}`;
    expect((await app.inject({ method: 'GET', url, headers: headers() })).json().schedule).toBe(
      'weekly:1:06:00'
    );
    const updated = await app.inject({
      method: 'PATCH',
      url,
      headers: headers(),
      payload: { schedule: 'daily:09:00' },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().recipients).toEqual(['ops@example.com']);
    await expect
      .poll(async () =>
        prisma.auditLog.findFirst({
          where: { action: 'report-template.updated', targetId: row.id, organizationId: org },
        })
      )
      .toMatchObject({
        changes: { before: { schedule: 'weekly:1:06:00' }, after: { schedule: 'daily:09:00' } },
      });
    const record = `/v1/records/report-template/${row.id}`;
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `${record}/notes`,
          headers: headers(),
          payload: { body: 'Reviewed' },
        })
      ).statusCode
    ).toBe(201);
    const timeline = (
      await app.inject({ method: 'GET', url: `${record}/timeline`, headers: headers() })
    ).json();
    expect(timeline.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'note', summary: 'Reviewed' }),
        expect.objectContaining({
          kind: 'change',
          changes: { schedule: { from: 'weekly:1:06:00', to: 'daily:09:00' } },
        }),
      ])
    );
    expect((await app.inject({ method: 'DELETE', url, headers: headers() })).statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url, headers: headers() })).statusCode).toBe(404);
  });

  it('lists system and own templates, duplicates system templates, and refuses system mutations', async () => {
    const list = (
      await app.inject({ method: 'GET', url: '/v1/reports/templates', headers: headers() })
    ).json();
    expect(list.data.map((row: { id: string }) => row.id)).toContain(system);
    expect(list.data.map((row: { id: string }) => row.id)).not.toContain(foreign);
    const url = `/v1/reports/templates/${system}`;
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url,
          headers: headers(),
          payload: { name: 'Overwrite' },
        })
      ).statusCode
    ).toBe(403);
    expect((await app.inject({ method: 'DELETE', url, headers: headers() })).statusCode).toBe(403);
    const response = await app.inject({
      method: 'POST',
      url: `${url}/duplicate`,
      headers: headers(),
    });
    expect(response.statusCode).toBe(201);
    const copy = response.json();
    expect(copy).toMatchObject({
      isDefault: false,
      canEdit: true,
      canChangeDelivery: true,
      schedule: null,
      lastRunAt: null,
      recipients: [],
      owner: { name: 'Template owner' },
    });
    expect(await prisma.reportTemplate.findUnique({ where: { id: copy.id } })).toMatchObject({
      organizationId: org,
      createdById: user,
    });
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: `/v1/reports/templates/${copy.id}`,
          headers: headers(),
          payload: { name: 'My copy' },
        })
      ).statusCode
    ).toBe(200);
  });

  it('hides another tenant’s template on every id route and record endpoint', async () => {
    const url = `/v1/reports/templates/${foreign}`;
    for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
      expect(
        (
          await app.inject({
            method,
            url,
            headers: headers(),
            ...(method === 'PATCH' ? { payload: { name: 'Stolen' } } : {}),
          })
        ).statusCode
      ).toBe(404);
    }
    expect(
      (await app.inject({ method: 'POST', url: `${url}/duplicate`, headers: headers() })).statusCode
    ).toBe(404);
    for (const suffix of ['notes', 'timeline']) {
      expect(
        (
          await app.inject({
            method: 'GET',
            url: `/v1/records/report-template/${foreign}/${suffix}`,
            headers: headers(),
          })
        ).statusCode
      ).toBe(404);
    }
  });

  it.each([{ schedule: 'daily:25:00' }, { recipients: ['not-email'] }])(
    'rejects invalid delivery settings %j',
    async (delivery) => {
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/v1/reports/templates',
            headers: headers(),
            payload: {
              name: 'Invalid',
              reportType: 'OBJECTS',
              rowGroupBy: 'VEHICLE',
              config,
              ...delivery,
            },
          })
        ).statusCode
      ).toBe(400);
    }
  );
});
