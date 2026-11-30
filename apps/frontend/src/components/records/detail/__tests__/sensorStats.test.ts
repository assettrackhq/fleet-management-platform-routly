import { beforeAll, describe, expect, it } from 'vitest';
import {
  formatSensorStat,
  requestedSensorStats,
  sensorStatColumns,
  sensorStatSection,
} from '@/components/records/detail/sensorStats';
import i18n from '@/i18n';
import { formatDuration } from '@/lib/formatters';

describe('sensor statistic columns', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('names a counter by what it counts and the rest by sensor and statistic', () => {
    const headers = new Map(sensorStatColumns(i18n.t).map((column) => [column.key, column.header]));
    expect(headers.get('sensor:fuel_consumed.delta')).toBe('Fuel consumed');
    expect(headers.get('sensor:door.timeOn')).toBe('Door: time on');
    expect(headers.get('sensor:temperature.max')).toBe('Temperature (refrigerator): max');
  });

  it('starts hidden, and asks the server only for the columns on screen', () => {
    expect(sensorStatColumns(i18n.t).every((column) => column.defaultVisible === false)).toBe(true);
    expect(requestedSensorStats(['startTime', 'sensor:fuel_consumed.delta', 'distance'])).toEqual([
      'fuel_consumed.delta',
    ]);
  });

  it('formats a value with its unit, time on as a duration, nothing as nothing', () => {
    expect(formatSensorStat({ value: 12.34, unit: 'L' })).toBe('12.3 L');
    expect(formatSensorStat({ value: 3600, unit: 's' })).toBe(formatDuration(3600));
    expect(formatSensorStat({ value: null, unit: 'L' })).toBeNull();
  });

  it('becomes a Home section only when the record carries statistics', () => {
    expect(sensorStatSection(i18n.t, undefined)).toEqual([]);
    const [section] = sensorStatSection(i18n.t, {
      'fuel_consumed.delta': { value: 4.2, unit: 'L' },
      'door.timeOn': { value: null, unit: 's' },
    });
    expect(section.title).toBe('Sensors');
    expect(section.fields).toEqual([
      { label: 'Fuel consumed', value: '4.2 L' },
      { label: 'Door: time on', value: '—' },
    ]);
  });
});
