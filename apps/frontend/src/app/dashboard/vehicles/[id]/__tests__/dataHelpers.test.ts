import { describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import type { VehicleMessage, VehicleState } from '@/lib/api';
import { chartKeys } from '../tabs/data/chartKeys';
import { clampWindow } from '../tabs/data/clampWindow';
import { toCsv, toWhere } from '../tabs/data/log/logQuery';
import { isStale } from '../tabs/data/reading';

const t = i18n.t.bind(i18n);

describe('toWhere', () => {
  it('joins complete rows and skips the ones still being typed', () => {
    expect(
      toWhere([
        { key: 'speed', op: 'gt', value: '80' },
        { key: 'can.engine.rpm', op: 'gte', value: '1500' },
        { key: '', op: 'lt', value: '3' },
      ])
    ).toEqual({ where: 'speed:gt:80,can.engine.rpm:gte:1500' });
  });

  it('refuses what the API would refuse', () => {
    expect(toWhere([{ key: 'speed', op: 'gt', value: 'fast' }])).toHaveProperty('error');
    expect(toWhere([{ key: 'bad key', op: 'gt', value: '1' }])).toHaveProperty('error');
  });
});

describe('toCsv', () => {
  const row = {
    timestamp: '2026-10-05T10:00:00Z',
    lat: 52.1,
    lon: 21,
    speed: 54,
    course: 90,
    ignition: true,
    satellites: 11,
    params: { 'din,1': 1 },
  } as unknown as VehicleMessage;

  it('writes the table columns and quotes a header with a comma', () => {
    const [head, body] = toCsv([row], ['din,1'], false).split('\n');
    expect(head).toBe('timestamp,lat,lon,speed,course,ignition,satellites,"din,1"');
    expect(body).toBe('2026-10-05T10:00:00Z,52.1,21,54,90,true,11,1');
  });

  it('leaves ignition out for a trailer', () => {
    expect(toCsv([row], [], true).split('\n')[0]).not.toContain('ignition');
  });
});

describe('clampWindow', () => {
  const now = Date.parse('2026-10-06T12:00:00Z');

  it('keeps a short period, capped at now', () => {
    expect(
      clampWindow({ from: '2026-10-06T00:00:00Z', to: '2026-10-06T23:59:59Z' }, 7, now)
    ).toEqual({ from: '2026-10-06T00:00:00.000Z', to: '2026-10-06T12:00:00.000Z', clamped: false });
  });

  it('cuts a long one to its last days and says so', () => {
    const window = clampWindow(
      { from: '2026-09-01T00:00:00Z', to: '2026-10-06T00:00:00Z' },
      7,
      now
    );
    expect(window).toEqual({
      from: '2026-09-29T00:00:00.000Z',
      to: '2026-10-06T00:00:00.000Z',
      clamped: true,
    });
  });
});

describe('isStale', () => {
  it('greys a sensor that lags the last message by more than a quarter hour', () => {
    expect(isStale('2026-10-06T11:00:00Z', '2026-10-06T12:00:00Z')).toBe(true);
    expect(isStale('2026-10-06T11:50:00Z', '2026-10-06T12:00:00Z')).toBe(false);
    expect(isStale(null, '2026-10-06T12:00:00Z')).toBe(true);
  });
});

describe('chartKeys', () => {
  const state = {
    sensors: [
      { key: 'speed', kind: 'channel', value: 0, source: 'position.speed' },
      { key: 'engineRpm', kind: 'mapped', value: 650, source: 'can.engine.rpm' },
      { key: 'vin', kind: 'mapped', value: 'WDB\u2026', source: 'can.vin' },
    ],
    raw: { params: { 'can.engine.rpm': 650, din1: 1 } },
  } as unknown as VehicleState;

  it('charts a mapped sensor by its raw parameter, skips text, and adds raw keys once', () => {
    expect(chartKeys(state, t, true)).toEqual([
      { value: 'speed', label: 'Speed' },
      { value: 'can.engine.rpm', label: 'can.engine.rpm' },
      { value: 'din1', label: 'din1' },
    ]);
  });

  it('offers a reader without raw access the channels alone', () => {
    // `/series` answers 403 for a raw parameter below MANAGER, so a key the
    // combobox offers has to be one this reader may ask for.
    expect(chartKeys(state, t, false).map((key) => key.value)).toEqual(['speed']);
  });
});
