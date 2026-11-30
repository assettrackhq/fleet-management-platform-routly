import { beforeAll, describe, expect, it } from 'vitest';
import {
  capturedSensorColumns,
  capturedSensorSection,
  formatCapturedValue,
} from '@/components/records/detail/capturedSensors';
import i18n from '@/i18n';

describe('captured sensor values', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('offers a hidden column per sensor type a value can be captured from', () => {
    const columns = capturedSensorColumns(i18n.t);
    expect(columns.every((column) => column.defaultVisible === false)).toBe(true);
    const keys = columns.map((column) => column.key);
    expect(keys).toContain('captured:fuel_level');
    expect(keys).not.toContain('captured:driver_id');
    expect(columns.find((c) => c.key === 'captured:door')?.header).toBe('Door (at the event)');
  });

  it('reads an on/off sensor as On or Off, a number with its unit, nothing as nothing', () => {
    expect(formatCapturedValue(i18n.t, 'door', { value: 1, unit: null })).toBe('On');
    expect(formatCapturedValue(i18n.t, 'door', { value: 0, unit: null })).toBe('Off');
    expect(formatCapturedValue(i18n.t, 'rpm', { value: 1450, unit: null })).toMatch(/^1.?450$/);
    expect(formatCapturedValue(i18n.t, 'temperature', { value: null, unit: '°C' })).toBeNull();
    expect(formatCapturedValue(i18n.t, 'temperature', undefined)).toBeNull();
  });

  it('adds a panel section only when the event captured something', () => {
    expect(capturedSensorSection(i18n.t, {})).toEqual([]);
    const [section] = capturedSensorSection(i18n.t, {
      load_weight: { value: null, unit: 'kg' },
      door: { value: 1, unit: null },
    });
    expect(section.title).toBe('Sensors at the event');
    expect(section.fields).toEqual([
      { label: 'Load weight', value: '—' },
      { label: 'Door', value: 'On' },
    ]);
  });
});
