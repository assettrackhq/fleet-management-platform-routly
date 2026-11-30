import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STATE_MODE,
  parseDisplayConfig,
  resolveStateMode,
  SYSTEM_STATE_SLUGS,
} from '../types/eventConfig.js';

describe('resolveStateMode', () => {
  it('defaults every trigger but sensor leaps to stateful', () => {
    expect(DEFAULT_STATE_MODE.SENSOR_LEAP).toBe('POINT');
    for (const [type, mode] of Object.entries(DEFAULT_STATE_MODE)) {
      if (type === 'SENSOR_LEAP') continue;
      expect(mode).toBe('STATEFUL');
    }
    expect(resolveStateMode('THRESHOLD', null)).toBe('STATEFUL');
    expect(resolveStateMode('THRESHOLD', undefined)).toBe('STATEFUL');
  });

  it('keeps an explicit choice and drops garbage to the default', () => {
    expect(resolveStateMode('THRESHOLD', 'POINT')).toBe('POINT');
    expect(resolveStateMode('SENSOR_LEAP', 'STATEFUL')).toBe('STATEFUL');
    expect(resolveStateMode('THRESHOLD', 'SOMEDAY')).toBe('STATEFUL');
  });
});

describe('parseDisplayConfig', () => {
  it('fills every default for nothing stored', () => {
    expect(parseDisplayConfig(null)).toEqual({
      showOnMap: true,
      showInUnitList: true,
      color: undefined,
      icon: undefined,
      priority: 0,
      holdMinutes: 0,
    });
    expect(parseDisplayConfig(undefined)).toEqual(parseDisplayConfig(null));
  });

  it('keeps what is stored and falls back for the rest', () => {
    expect(parseDisplayConfig({ color: 'event-green', priority: 10 })).toMatchObject({
      showOnMap: true,
      color: 'event-green',
      priority: 10,
      holdMinutes: 0,
    });
  });

  it('reads garbage as defaults rather than throwing the list', () => {
    expect(parseDisplayConfig({ priority: 'lots' })).toMatchObject({ priority: 0 });
    const parsed = parseDisplayConfig('green');
    expect(parsed).toMatchObject({ priority: 0, holdMinutes: 0 });
    expect('color' in parsed).toBe(false);
  });

  it('keeps the readable fields when one of them is unreadable', () => {
    // One bad field used to reset the whole object, so a stored priority and
    // icon vanished because somebody sent a priority as a string.
    expect(parseDisplayConfig({ priority: 'lots', icon: 'pause', showOnMap: false })).toMatchObject(
      { priority: 0, icon: 'pause', showOnMap: false }
    );
  });

  it('reads an empty colour or icon as unset, not as a reason to reset', () => {
    // The Display tab's "Automatic" option is an empty <option value="">, so
    // this is what the form sends for "no colour chosen".
    expect(parseDisplayConfig({ color: '', icon: '', priority: 30 })).toEqual({
      showOnMap: true,
      showInUnitList: true,
      color: null,
      icon: null,
      priority: 30,
      holdMinutes: 0,
    });
  });
});

describe('SYSTEM_STATE_SLUGS', () => {
  it('names the five built-in states', () => {
    expect([...SYSTEM_STATE_SLUGS]).toEqual([
      'moving',
      'idling',
      'parked',
      'offline',
      'in-geofence',
    ]);
  });
});
