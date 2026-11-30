import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { vehicles } from '../data';
import { server } from '../node.js';

/** The «Data» tab's demo routes: per vehicle, under the API's rules, and honest about trailers. */

const BASE = 'http://demo.local/api/v1/vehicles';
// Reporting within the last hour, so a window ending now holds its messages.
const fresh = (v: (typeof vehicles)[number]) =>
  !!v.lastPosition && Date.now() - new Date(v.lastPosition.timestamp).getTime() < 3_600_000;
const truck = vehicles.find((v) => v.assetClass === 'POWERED' && fresh(v));
const trailer = vehicles.find((v) => v.assetClass === 'UNPOWERED' && fresh(v));
if (!truck || !trailer) throw new Error('the demo fleet has lost its truck or its trailer');

const now = Date.now();
const hours = (n: number) => new Date(now - n * 3_600_000).toISOString();
const span = (fromHours: number) =>
  `from=${encodeURIComponent(hours(fromHours))}&to=${encodeURIComponent(hours(0))}`;

async function get<T>(path: string): Promise<{ status: number; body: T }> {
  const res = await fetch(`${BASE}${path}`);
  return { status: res.status, body: res.status === 404 ? (null as T) : ((await res.json()) as T) };
}

interface Sensor {
  key: string;
  value: unknown;
  updatedAt: string | null;
}
interface State {
  vehicleId: string;
  lastSeen: string | null;
  sensors: Sensor[];
  raw: { params: Record<string, number> } | null;
}
interface Log {
  rows: {
    timestamp: string;
    speed: number;
    ignition: boolean | null;
    params: Record<string, number | null>;
  }[];
  page: { nextCursor: string | null };
}
interface Series {
  bucketSeconds: number;
  series: { key: string; points: unknown[] }[];
}

describe('vehicle data demo handlers', () => {
  beforeAll(() => server.listen());
  afterAll(() => server.close());

  it('answers each vehicle with its own state, ending at its fixture position', async () => {
    const { body } = await get<State>(`/${truck.id}/state`);
    expect(body.vehicleId).toBe(truck.id);
    expect(body.lastSeen).toBe(truck.lastPosition?.timestamp);
    expect(body.raw?.params['can.engine.rpm']).toBeTypeOf('number');
    expect((await get(`/veh_nobody/state`)).status).toBe(404);
  });

  it('gives a trailer no ignition and no engine', async () => {
    const { body } = await get<State>(`/${trailer.id}/state`);
    const keys = body.sensors.map((s) => s.key);
    expect(keys).not.toContain('ignition');
    expect(keys).not.toContain('engineRpm');
    expect(
      Object.keys(body.raw?.params ?? {}).filter((k) => k.startsWith('can.') || k === 'din1')
    ).toEqual([]);

    const log = await get<Log>(`/${trailer.id}/messages?${span(1)}`);
    expect(log.body.rows.length).toBeGreaterThan(0);
    expect(log.body.rows.every((row) => row.ignition === null)).toBe(true);
  });

  it('refuses a message window longer than seven days', async () => {
    expect((await get(`/${truck.id}/messages?${span(24 * 7 + 1)}`)).status).toBe(400);
  });

  it('pages the log newest first without overlap', async () => {
    const first = await get<Log>(
      `/${truck.id}/messages?${span(2)}&limit=3&params=can.engine.rpm,din9`
    );
    expect(first.body.rows).toHaveLength(3);
    expect(first.body.rows[0].timestamp).toBe(truck.lastPosition?.timestamp);
    expect(first.body.rows[0].params).toHaveProperty('din9', null);

    const cursor = first.body.page.nextCursor;
    expect(cursor).toBeTruthy();
    const second = await get<Log>(`/${truck.id}/messages?${span(2)}&limit=3&cursor=${cursor}`);
    const oldestFirst = first.body.rows.at(-1)?.timestamp ?? '';
    expect(second.body.rows[0].timestamp < oldestFirst).toBe(true);
  });

  it('filters the log the way the API does, before paging', async () => {
    const where = encodeURIComponent('speed:gt:0');
    const moving = await get<Log>(`/${truck.id}/messages?${span(24)}&limit=50&where=${where}`);
    expect(moving.body.rows.length).toBeGreaterThan(0);
    expect(moving.body.rows.every((row) => row.speed > 0)).toBe(true);

    const absent = await get<Log>(`/${truck.id}/messages?${span(2)}&where=nothing.here:gte:0`);
    expect(absent.body.rows).toEqual([]);
    expect((await get(`/${truck.id}/messages?${span(2)}&where=speed:above:1`)).status).toBe(400);
  });

  it('keeps a week of chart to about five hundred points and charts raw parameters', async () => {
    const { body } = await get<Series>(
      `/${truck.id}/series?keys=speed,can.engine.rpm&${span(24 * 7)}`
    );
    expect(body.series[0].points.length).toBeLessThanOrEqual(500);
    expect(body.series[1].points.length).toBeGreaterThan(0);

    const towed = await get<Series>(`/${trailer.id}/series?keys=ignition&${span(24)}`);
    expect(towed.body.series[0].points).toEqual([]);
  });

  it('names the tracker on the vehicle detail', async () => {
    const { body } = await get<{ device: { type: string; phone: string } }>(`/${truck.id}`);
    expect(body.device.type).toMatch(/^Teltonika /);
    expect(body.device.phone).toMatch(/^\+48 /);
  });
});
