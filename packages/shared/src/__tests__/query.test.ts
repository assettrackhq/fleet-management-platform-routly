import { describe, expect, it } from 'vitest';
import { DriversQueryParamsSchema } from '../types/drivers.js';
import { queryBoolean } from '../types/query.js';

describe('queryBoolean', () => {
  it('treats truthy query strings as true', () => {
    expect(queryBoolean.parse('true')).toBe(true);
    expect(queryBoolean.parse('1')).toBe(true);
    expect(queryBoolean.parse(true)).toBe(true);
  });

  it('treats the string "false" as false (the z.coerce.boolean footgun)', () => {
    expect(queryBoolean.parse('false')).toBe(false);
    expect(queryBoolean.parse('0')).toBe(false);
    expect(queryBoolean.parse('')).toBe(false);
    expect(queryBoolean.parse(false)).toBe(false);
  });

  it('is case/whitespace insensitive', () => {
    expect(queryBoolean.parse(' False ')).toBe(false);
    expect(queryBoolean.parse('TRUE')).toBe(true);
  });

  it('rejects unexpected values rather than silently coercing them', () => {
    expect(() => queryBoolean.parse('maybe')).toThrow();
    expect(() => queryBoolean.parse(2)).toThrow();
  });
});

describe('DriversQueryParamsSchema.hasDriverKey', () => {
  it('parses ?hasDriverKey=false as false (BUG #8 regression)', () => {
    const parsed = DriversQueryParamsSchema.parse({ hasDriverKey: 'false' });
    expect(parsed.hasDriverKey).toBe(false);
  });

  it('parses ?hasDriverKey=true as true', () => {
    const parsed = DriversQueryParamsSchema.parse({ hasDriverKey: 'true' });
    expect(parsed.hasDriverKey).toBe(true);
  });

  it('leaves hasDriverKey undefined when omitted', () => {
    const parsed = DriversQueryParamsSchema.parse({});
    expect(parsed.hasDriverKey).toBeUndefined();
  });
});
