import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node.js';

async function call(method: string, path: string, body?: unknown) {
  const response = await fetch(`http://demo.test/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    json: text ? (JSON.parse(text) as Record<string, unknown>) : null,
  };
}
const names = async (path: string) => {
  const { json } = await call('GET', `${path}?limit=100`);
  return (json as unknown as { data: { name: string }[] }).data.map((row) => row.name);
};

beforeAll(() => server.listen());
afterAll(() => server.close());

describe.each([
  ['geofences', { name: 'Test depot', type: 'CIRCLE', centerLat: 52, centerLon: 21, radius: 300 }],
  ['drivers', { name: 'Test Driver' }],
])('%s writes', (area, fields) => {
  it('keeps a record made, renamed and deleted in the list', async () => {
    const created = await call('POST', `/v1/${area}`, fields);
    expect(created.status).toBe(201);
    const rowId = created.json?.id as string;
    expect(await names(`/v1/${area}`)).toContain(fields.name);

    await call('PATCH', `/v1/${area}/${rowId}`, { name: 'Renamed' });
    const listed = await names(`/v1/${area}`);
    expect(listed).toContain('Renamed');
    expect(listed).not.toContain(fields.name);

    expect((await call('DELETE', `/v1/${area}/${rowId}`)).status).toBe(204);
    expect(await names(`/v1/${area}`)).not.toContain('Renamed');
  });

  it('refuses a record with no name and a change to one that is not there', async () => {
    expect((await call('POST', `/v1/${area}`, {})).status).toBe(400);
    expect((await call('PATCH', `/v1/${area}/missing`, { name: 'x' })).status).toBe(404);
  });
});
