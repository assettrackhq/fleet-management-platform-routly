import { describe, expect, it } from 'vitest';
import {
  buildCustomFieldsSchema,
  CreateCustomFieldSchema,
  UpdateCustomFieldSchema,
} from '../types/customFields.js';

const definitions = [
  { key: 'text', type: 'TEXT', required: false, options: null },
  { key: 'number', type: 'NUMBER', required: false, options: null },
  { key: 'select', type: 'SELECT', required: false, options: ['North', 'South'] },
  { key: 'date', type: 'DATE', required: false, options: null },
] as const;
const schema = buildCustomFieldsSchema(
  definitions.map((def) => ({ ...def, options: def.options ? [...def.options] : null }))
);

describe('vehicle custom-field value contract', () => {
  it('accepts all four types, zero, and a leap day; removes null values', () => {
    expect(
      schema.parse({ text: 'Contract 217', number: 0, select: 'North', date: '2028-02-29' })
    ).toEqual({ text: 'Contract 217', number: 0, select: 'North', date: '2028-02-29' });
    expect(schema.parse({ text: null, number: null, select: null, date: null })).toEqual({});
    expect(schema.parse({})).toEqual({});
  });
  it.each([
    ['text', 'x'.repeat(501)],
    ['text', 12],
    ['number', '12'],
    ['number', Infinity],
    ['number', NaN],
    ['select', 'Depot'],
    ['date', '2026-02-30'],
    ['date', '2026-1-02'],
    ['date', '2026-10-21T00:00:00Z'],
    ['unknown', null],
    ['unknown', 'value'],
  ])('rejects invalid %s with the offending key', (key, value) => {
    const parsed = schema.safeParse({ [key]: value });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues[0]?.path).toEqual([key]);
  });
  it.each([{}, { cost: null }, { cost: '' }])('enforces required fields for %j', (value) => {
    const required = buildCustomFieldsSchema([
      { key: 'cost', type: 'TEXT', required: true, options: null },
    ]);
    expect(required.safeParse(value).success).toBe(false);
  });
  it('requires non-empty unique SELECT options and refuses immutable patch fields', () => {
    const definition = { key: 'cost', label: 'Cost centre', type: 'SELECT' };
    for (const options of [null, [], ['North', 'North'], ['']])
      expect(CreateCustomFieldSchema.safeParse({ ...definition, options }).success).toBe(false);
    expect(CreateCustomFieldSchema.safeParse({ ...definition, options: ['North'] }).success).toBe(
      true
    );
    expect(
      CreateCustomFieldSchema.safeParse({ ...definition, type: 'TEXT', options: ['North'] }).success
    ).toBe(false);
    expect(UpdateCustomFieldSchema.parse({ label: 'Department' })).toEqual({ label: 'Department' });
    expect(UpdateCustomFieldSchema.safeParse({ key: 'new' }).success).toBe(false);
    expect(UpdateCustomFieldSchema.safeParse({ type: 'NUMBER' }).success).toBe(false);
  });
});
