import { describe, expect, it } from 'vitest';
import {
  checkSecretKeys,
  defaultProperties,
  mergeProperties,
  type PropertyDef,
  parsePropertySchema,
  propertySchemaSchema,
} from '../propertySchema.js';

const SCHEMA: PropertyDef[] = parsePropertySchema([
  { key: 'apn', label: 'APN', type: 'string', required: true },
  { key: 'period', label: 'Period', type: 'number', unit: 's', default: 30 },
  { key: 'ble', label: 'BLE', type: 'boolean', default: false },
  { key: 'mode', label: 'Mode', type: 'enum', options: ['eco', 'track'] },
  { key: 'smsPin', label: 'SMS PIN', type: 'secret' },
]);

describe('the property schema of a device type', () => {
  it('refuses duplicate keys, an enum without options and a default of the wrong type', () => {
    const result = propertySchemaSchema.safeParse([
      { key: 'a', label: 'A', type: 'string' },
      { key: 'a', label: 'A again', type: 'string' },
      { key: 'm', label: 'M', type: 'enum' },
      { key: 'n', label: 'N', type: 'number', default: 'ten' },
      { key: 's', label: 'S', type: 'secret', default: 'x' },
    ]);
    expect(result.success).toBe(false);
    const messages = result.error?.issues.map((issue) => issue.message) ?? [];
    expect(messages).toEqual(
      expect.arrayContaining([
        'Duplicate key a',
        'An enum needs options',
        'Must be a number',
        'A secret has no default',
      ])
    );
  });

  it('reads a stored schema that no longer parses as no properties', () => {
    expect(parsePropertySchema([{ key: 1 }])).toEqual([]);
    expect(parsePropertySchema(null)).toEqual([]);
  });

  it('gives a device of the type its defaults and nothing else', () => {
    expect(defaultProperties(SCHEMA)).toEqual({ period: 30, ble: false });
  });
});

describe('merging properties a request sent', () => {
  it('keeps what fits and clears with null', () => {
    const { properties, errors } = mergeProperties(
      SCHEMA,
      { apn: 'old', period: 30, mode: 'eco' },
      { apn: 'internet', mode: null }
    );
    expect(errors).toEqual([]);
    expect(properties).toEqual({ apn: 'internet', period: 30 });
  });

  it('refuses unknown keys, wrong types, secrets and an empty required one', () => {
    const { errors } = mergeProperties(
      SCHEMA,
      {},
      { color: 'red', period: '30', mode: 'off', smsPin: '1234', ble: 'yes' }
    );
    expect(errors).toEqual([
      { field: 'properties.color', message: 'Not a property of this device type' },
      { field: 'properties.period', message: 'Must be a number' },
      { field: 'properties.mode', message: 'Must be one of eco, track' },
      { field: 'properties.smsPin', message: 'Send a secret in `secrets`' },
      { field: 'properties.ble', message: 'Must be true or false' },
      { field: 'properties.apn', message: 'Required' },
    ]);
  });

  it('drops stored values the type no longer lists', () => {
    const { properties } = mergeProperties(SCHEMA, { apn: 'a', legacy: 1 }, {});
    expect(properties).toEqual({ apn: 'a' });
  });
});

describe('secrets a request may set', () => {
  it("allows the type's secrets and the tracker password, nothing else", () => {
    expect(checkSecretKeys(SCHEMA, ['smsPin', 'password'])).toEqual([]);
    expect(checkSecretKeys(SCHEMA, ['apn'])).toEqual([
      { field: 'secrets.apn', message: 'Not a secret of this device type' },
    ]);
  });
});
