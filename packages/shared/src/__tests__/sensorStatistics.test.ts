import { describe, expect, it } from 'vitest';
import {
  parseSensorStatKey,
  SENSOR_STAT_COLUMNS,
  sensorStatisticsFor,
  sensorStatsQuery,
} from '../types/sensorStatistics.js';

describe('sensor statistics catalogue', () => {
  it('gives counters a delta, measurements their range, on/off sensors their time on', () => {
    expect(sensorStatisticsFor('fuel_consumed')).toEqual(['initial', 'final', 'delta']);
    expect(sensorStatisticsFor('temperature')).toEqual(['initial', 'final', 'min', 'max', 'avg']);
    expect(sensorStatisticsFor('door')).toEqual(['timeOn']);
    expect(sensorStatisticsFor('driver_id')).toEqual([]);
  });

  it('offers only columns the catalogue can answer', () => {
    for (const key of SENSOR_STAT_COLUMNS) expect(parseSensorStatKey(key)).not.toBeNull();
  });

  it('refuses a statistic its type does not have, and anything that is not a pair', () => {
    expect(parseSensorStatKey('door.max')).toBeNull();
    expect(parseSensorStatKey('temperature.delta')).toBeNull();
    expect(parseSensorStatKey('nope.max')).toBeNull();
    expect(parseSensorStatKey('temperature.max.extra')).toBeNull();
  });
});

describe('sensorStatsQuery', () => {
  it('splits, trims and de-duplicates the list', () => {
    expect(sensorStatsQuery.parse(' fuel_consumed.delta,door.timeOn,fuel_consumed.delta,')).toEqual(
      ['fuel_consumed.delta', 'door.timeOn']
    );
  });

  it('rejects an unknown key and a list past the bound', () => {
    expect(sensorStatsQuery.safeParse('door.max').success).toBe(false);
    const many = SENSOR_STAT_COLUMNS.slice(0, 13).join(',');
    expect(sensorStatsQuery.safeParse(many).success).toBe(false);
  });
});
