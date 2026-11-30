import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { vehicleMessagesResponses } from '../responses.js';
import { buildApp, message, VEHICLE, withoutAdminBypass } from './app.js';

/** The raw message log: a manager's, at most a week a page, paged by time. */

const at = (minute: number) => new Date(Date.UTC(2026, 9, 5, 12, minute)).toISOString();
const LOG = [0, 1, 2, 3, 4].map((minute) =>
  message(at(minute), {
    speed: minute * 10,
    ignition: 1,
    sensors: { 'can.engine.rpm': 800 + minute },
  })
);
const DAY = `from=${encodeURIComponent(at(0))}&to=${encodeURIComponent(at(59))}`;
const url = (query: string) => `/v1/vehicles/${VEHICLE}/messages?${query}`;

describe('GET /v1/vehicles/:id/messages', () => {
  let restore: () => void;
  beforeEach(() => {
    restore = withoutAdminBypass();
  });
  afterEach(() => restore());

  it('refuses a USER', async () => {
    const { app } = buildApp({ role: 'USER', messages: LOG });
    expect((await app.inject({ url: url(DAY) })).statusCode).toBe(403);
  });

  it('refuses a window longer than seven days', async () => {
    const { app } = buildApp({ role: 'MANAGER', messages: LOG });
    const from = '2026-09-01T00:00:00.000Z';
    const to = '2026-09-08T00:00:01.000Z';
    const res = await app.inject({ url: url(`from=${from}&to=${to}`) });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/7 days/);
  });

  it('pages newest first until the cursor runs out', async () => {
    const { app } = buildApp({ role: 'MANAGER', messages: LOG });

    const first = (
      await app.inject({ url: url(`${DAY}&limit=2&params=can.engine.rpm,din1`) })
    ).json();
    expect(vehicleMessagesResponses.check[200].safeParse(first).success).toBe(true);
    expect(first.rows.map((r: { timestamp: string }) => r.timestamp)).toEqual([at(4), at(3)]);
    expect(first.rows[0].params).toEqual({ 'can.engine.rpm': 804, din1: null });
    expect(first.page.nextCursor).toBeTruthy();

    const second = (
      await app.inject({ url: url(`${DAY}&limit=2&cursor=${first.page.nextCursor}`) })
    ).json();
    expect(second.rows.map((r: { timestamp: string }) => r.timestamp)).toEqual([at(2), at(1)]);

    const third = (
      await app.inject({ url: url(`${DAY}&limit=2&cursor=${second.page.nextCursor}`) })
    ).json();
    expect(third.rows.map((r: { timestamp: string }) => r.timestamp)).toEqual([at(0)]);
    expect(third.page.nextCursor).toBeNull();
  });

  it('rejects a cursor it did not issue', async () => {
    const { app } = buildApp({ role: 'MANAGER', messages: LOG });
    expect((await app.inject({ url: url(`${DAY}&cursor=nonsense`) })).statusCode).toBe(400);
  });

  it('reads ignition as on for a powered vehicle and as nothing for a trailer', async () => {
    const powered = buildApp({ role: 'MANAGER', messages: LOG }).app;
    const trailer = buildApp({ role: 'MANAGER', assetClass: 'UNPOWERED', messages: LOG }).app;

    expect((await powered.inject({ url: url(DAY) })).json().rows[0].ignition).toBe(true);
    expect((await trailer.inject({ url: url(DAY) })).json().rows[0].ignition).toBeNull();
  });

  it('hands the filter to the store as columns and map keys', async () => {
    const { app, messageCalls } = buildApp({ role: 'MANAGER', messages: LOG });
    const where = encodeURIComponent('speed:gt:80,can.engine.rpm:gte:1500,constructor:eq:1');
    const res = await app.inject({ url: url(`${DAY}&where=${where}`) });

    expect(res.statusCode).toBe(200);
    expect(messageCalls[0].where).toEqual([
      { key: 'speed', column: 'speed', op: 'gt', value: 80 },
      { key: 'can.engine.rpm', sensor: 'can.engine.rpm', op: 'gte', value: 1500 },
      // A raw parameter, not the inherited property of the channel table.
      { key: 'constructor', sensor: 'constructor', op: 'eq', value: 1 },
    ]);
  });

  it.each([
    'speed:above:80',
    'speed:gt:',
    'speed:gt:fast',
    'a:gt:1,b:gt:1,c:gt:1,d:gt:1,e:gt:1,f:gt:1',
  ])('refuses the malformed filter %s', async (where) => {
    const { app } = buildApp({ role: 'MANAGER', messages: LOG });
    const res = await app.inject({ url: url(`${DAY}&where=${encodeURIComponent(where)}`) });
    expect(res.statusCode).toBe(400);
  });

  it('reads an inherited property name as a parameter the message lacks', async () => {
    const { app } = buildApp({ role: 'MANAGER', messages: LOG });
    const res = await app.inject({ url: url(`${DAY}&params=constructor,can.engine.rpm`) });

    expect(res.statusCode).toBe(200);
    expect(res.json().rows[0].params).toEqual({ constructor: null, 'can.engine.rpm': 804 });
  });

  it('answers an empty page when the window ends before the allocation', async () => {
    const { app, messageCalls } = buildApp({
      role: 'MANAGER',
      messages: LOG,
      allocatedAt: new Date(at(59)),
    });
    const res = await app.inject({ url: url(DAY) });

    expect(res.json().rows).toEqual([]);
    expect(messageCalls).toEqual([]);
  });

  it('matches nothing on a trailer ignition, without asking the store', async () => {
    const { app, messageCalls } = buildApp({
      role: 'MANAGER',
      assetClass: 'UNPOWERED',
      messages: LOG,
    });
    const res = await app.inject({ url: url(`${DAY}&where=ignition:eq:1`) });

    expect(res.json().rows).toEqual([]);
    expect(messageCalls).toEqual([]);
  });
});
