import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { vehicles } from '../../data';
import { fixtureUuid } from '../../fixtureUuid';
import { server } from '../../node.js';

/**
 * The demo's maintenance routes against the backend's rules: a record logged
 * on a plan moves it, a bare day is the whole day, a patch keeps what it does
 * not mention, and every row names its own vehicle.
 */

const BASE = 'http://demo.test/api/v1/maintenance';

interface Plan {
  id: string;
  vehicleId: string;
  status: string;
  lastServiceKm: number | null;
  vehicle: { id: string; name: string };
}
interface Row {
  id: string;
  cost: string | null;
  currency: string;
  planId: string | null;
  odometerKm: number | null;
  items: unknown[];
}

const call = async <T>(path: string, method = 'GET', body?: unknown) => {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
};

const plan = async (id: string) =>
  (await call<{ data: Plan[] }>('/plans?includeDisabled=true')).body.data.find(
    (row) => row.id === id
  );

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('maintenance mock', () => {
  it('moves an overdue plan to OK when a record is logged against it', async () => {
    const before = await plan(fixtureUuid('mp_oil_1'));
    expect(before?.status).toBe('OVERDUE');

    // No reading sent: the backend takes the vehicle's own, so does the demo.
    const created = await call<Row>('/records', 'POST', {
      vehicleId: before?.vehicleId,
      planId: fixtureUuid('mp_oil_1'),
      name: 'Oil and filter change',
      performedAt: new Date().toISOString(),
    });
    expect(created.status).toBe(201);
    expect(created.body.odometerKm).toBe(119_600);
    expect((await plan(fixtureUuid('mp_oil_1')))?.status).toBe('OK');
  });

  it('reads a bare to=YYYY-MM-DD as the whole day', async () => {
    await call<Row>('/records', 'POST', {
      vehicleId: vehicles[0].id,
      name: 'Late-evening puncture',
      performedAt: '2026-01-15T21:30:00.000Z',
    });
    const { body } = await call<{ data: Array<{ name: string }> }>(
      '/records?from=2026-01-15&to=2026-01-15'
    );
    expect(body.data.map((row) => row.name)).toContain('Late-evening puncture');
  });

  it('keeps an itemised cost, and honours items, currency and planId on patch', async () => {
    const { body: row } = await call<Row>(`/records/${fixtureUuid('mr_1')}`, 'PATCH', {
      name: 'Oil and filter change',
      cost: null,
      currency: 'SEK',
      items: [{ kind: 'PART', description: 'Oil filter', quantity: 2, unitPrice: 50 }],
    });
    expect(row.cost).toBe('100.00');
    expect(row.currency).toBe('SEK');
    expect(row.items).toHaveLength(1);

    const relinked = await call<Row>(`/records/${fixtureUuid('mr_1')}`, 'PATCH', {
      planId: fixtureUuid('mp_brakes_1'),
    });
    expect(relinked.body.planId).toBe(fixtureUuid('mp_brakes_1'));
    expect((await plan(fixtureUuid('mp_brakes_1')))?.lastServiceKm).toBe(104_000);
  });

  it('refuses a hand-typed origin once a plan has records, and takes other edits', async () => {
    const refused = await call(`/plans/${fixtureUuid('mp_tyres_1')}`, 'PATCH', {
      lastServiceKm: 1,
    });
    expect(refused.status).toBe(409);
    const renamed = await call<Plan>(`/plans/${fixtureUuid('mp_tyres_1')}`, 'PATCH', {
      intervalKm: 12_000,
    });
    expect(renamed.status).toBe(200);
  });

  it('names the vehicle a plan belongs to, beyond the first few of the fleet', async () => {
    const far = vehicles[9];
    const { body } = await call<Plan>('/plans', 'POST', { vehicleId: far.id, name: 'Wash' });
    expect(body.vehicle).toMatchObject({ id: far.id, name: far.name });
  });

  it('applies a template once per vehicle and reports the second run as skipped', async () => {
    const target = vehicles.find((row) => row.assetClass !== 'UNPOWERED') ?? vehicles[0];
    type Applied = { created: unknown[]; skipped: Array<{ vehicleId: string }> };
    const first = await call<Applied>(`/templates/${fixtureUuid('mt_brakes')}/apply`, 'POST', {
      vehicleIds: [target.id],
    });
    const second = await call<Applied>(`/templates/${fixtureUuid('mt_brakes')}/apply`, 'POST', {
      vehicleIds: [target.id],
    });
    expect(first.body.created.length + first.body.skipped.length).toBe(1);
    expect(second.body.created).toHaveLength(0);
    expect(second.body.skipped.map((row) => row.vehicleId)).toEqual([target.id]);
  });

  it('orders the journal by the requested column, missing figures last', async () => {
    const byKm = await call<{ data: Array<{ odometerKm: number | null }> }>(
      '/records?sort=odometer&dir=desc&limit=200'
    );
    const kms = byKm.body.data.map((row) => row.odometerKm);
    const known = kms.filter((value): value is number => value !== null);
    expect(known).toEqual([...known].sort((a, b) => b - a));
    expect(kms.slice(known.length).every((value) => value === null)).toBe(true);

    const byDate = await call<{ data: Array<{ performedAt: string }> }>(
      '/records?sort=performedAt&dir=asc&limit=200'
    );
    const dates = byDate.body.data.map((row) => row.performedAt);
    expect(dates).toEqual([...dates].sort());
  });
});
