import { describe, expect, it } from 'vitest';
import type { DevicePropertyDef } from '@/lib/api';
import { type DeviceFormValues, propertyValues, toDeviceInput } from './formValues';

const DEFS = [
  { key: 'apn', label: 'APN', type: 'string', required: true },
  { key: 'period', label: 'Period', type: 'number', required: false, default: 30 },
  { key: 'ble', label: 'BLE', type: 'boolean', required: false },
  { key: 'pin', label: 'PIN', type: 'secret', required: false },
] as DevicePropertyDef[];

const values = (over: Partial<DeviceFormValues> = {}): DeviceFormValues => ({
  deviceTypeId: 'dt_1',
  ident: '359633100109001',
  phone: '',
  provider: 'flespi',
  providerDeviceId: '',
  installedAt: '',
  properties: { apn: 'internet', period: '30', ble: false },
  secrets: {},
  ...over,
});

describe('the Device section form', () => {
  it('shows stored values, defaults where none is stored, and no secret', () => {
    expect(propertyValues(DEFS, { apn: 'internet' })).toEqual({
      apn: 'internet',
      period: '30',
      ble: false,
    });
  });

  it('sends only what was touched, typed, and an empty field as null', () => {
    const body = toDeviceInput(
      values({ phone: ' ', provider: '', properties: { apn: '', period: '60', ble: true } }),
      { phone: true, provider: true, properties: { period: true, apn: true } },
      DEFS
    );
    expect(body).toEqual({ phone: null, provider: null, properties: { apn: null, period: 60 } });
  });

  it('sends every property of a new type, so the server checks the set', () => {
    const body = toDeviceInput(values(), { deviceTypeId: true }, DEFS);
    expect(body).toEqual({
      deviceTypeId: 'dt_1',
      properties: { apn: 'internet', period: 30, ble: false },
    });
  });

  it('sends a secret only when one was typed', () => {
    expect(toDeviceInput(values({ secrets: { password: '', pin: '1234' } }), {}, DEFS)).toEqual({
      secrets: { pin: '1234' },
    });
  });
});
