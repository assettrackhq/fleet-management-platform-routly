import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node.js';

const base = 'http://demo.test/v1';
async function send(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
}
beforeAll(() => server.listen());
afterAll(() => server.close());

describe('demo report templates', () => {
  it('serves the catalogue, refuses system mutations, and duplicates into an editable template', async () => {
    const { body } = await send('/reports/templates');
    const system = body.data.find((row: { isDefault: boolean }) => row.isDefault);
    expect(system.owner).toBeNull();
    expect(
      (await send(`/reports/templates/${system.id}`, 'PATCH', { name: 'Overwrite' })).status
    ).toBe(403);
    expect((await send(`/reports/templates/${system.id}`, 'DELETE')).status).toBe(403);
    const copy = await send(`/reports/templates/${system.id}/duplicate`, 'POST');
    expect(copy.status).toBe(201);
    expect(copy.body).toMatchObject({
      isDefault: false,
      schedule: null,
      recipients: [],
      owner: { email: expect.any(String) },
    });
    const updated = await send(`/reports/templates/${copy.body.id}`, 'PATCH', {
      schedule: 'daily:09:00',
      recipients: ['ops@example.com'],
    });
    expect(updated.body).toMatchObject({
      schedule: 'daily:09:00',
      recipients: ['ops@example.com'],
    });
    const record = `/records/report-template/${copy.body.id}`;
    expect((await send(`${record}/notes`, 'POST', { body: 'Reviewed' })).status).toBe(201);
    const timeline = (await send(`${record}/timeline`)).body.data;
    expect(timeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'note', summary: 'Reviewed' }),
        expect.objectContaining({
          kind: 'change',
          changes: expect.objectContaining({ schedule: { from: null, to: 'daily:09:00' } }),
        }),
      ])
    );
    expect((await send(`/reports/templates/${copy.body.id}`, 'DELETE')).status).toBe(204);
    expect((await send(`/reports/templates/${copy.body.id}`)).status).toBe(404);
  });

  it('creates a config that survives reads and rejects malformed delivery settings', async () => {
    const input = {
      name: 'My report',
      reportType: 'OBJECTS',
      rowGroupBy: 'VEHICLE',
      config: {
        reportType: 'OBJECTS',
        rowGroupBy: 'VEHICLE',
        vehicleIds: ['v1'],
        columns: ['tripCount'],
      },
      schedule: 'weekly:1:06:00',
      recipients: ['ops@example.com'],
    };
    const created = await send('/reports/templates', 'POST', input);
    expect(created.status).toBe(201);
    expect((await send(`/reports/templates/${created.body.id}`)).body.config).toEqual(input.config);
    expect(
      (await send(`/reports/templates/${created.body.id}`, 'PATCH', { schedule: 'daily:29:00' }))
        .status
    ).toBe(400);
    expect(
      (await send('/reports/templates', 'POST', { ...input, recipients: ['broken'] })).status
    ).toBe(400);
    await send(`/reports/templates/${created.body.id}`, 'DELETE');
  });
});
