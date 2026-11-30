import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import {
  bufferInteger,
  cachePrecision,
  exactTrue,
  fuelPrice,
  integer,
  numeric,
  offlineMinutes,
  orDefault,
  positive,
  retentionDays,
  smtpBoolean,
  smtpInteger,
  switchOverride,
  trimmedDefault,
  unlessFalse,
} from '../parsers.js';

/** Table of `[input, expected]` for one parser; `undefined` is the unset variable. */
function cases(parser: ZodType, table: Array<[string | undefined, unknown]>) {
  it.each(table)('%j -> %j', (input, expected) => {
    expect(parser.parse(input)).toEqual(expected);
  });
}

describe('booleans', () => {
  describe('exactTrue', () => {
    cases(exactTrue, [
      ['true', true],
      ['TRUE', false],
      ['1', false],
      ['', false],
      [undefined, false],
    ]);
  });

  describe('unlessFalse', () => {
    cases(unlessFalse, [
      ['false', false],
      ['FALSE', true],
      ['0', true],
      ['', true],
      [undefined, true],
    ]);
  });

  describe('smtpBoolean', () => {
    cases(smtpBoolean, [
      ['true', true],
      ['1', true],
      ['false', false],
      ['0', false],
      ['yes', false],
      ['', undefined],
      [undefined, undefined],
    ]);
  });

  describe('switchOverride', () => {
    cases(switchOverride, [
      ['true', true],
      ['false', false],
      ['1', undefined],
      ['', undefined],
      [undefined, undefined],
    ]);
  });
});

describe('integer', () => {
  describe('with fallback 3001', () => {
    cases(integer(3001), [
      [undefined, 3001],
      ['', 3001],
      ['8080', 8080],
      ['8080abc', 8080],
      ['-5', -5],
    ]);
  });

  it('fails validation, naming the problem, when there is no numeric prefix', () => {
    const result = integer(3001).safeParse('abc');
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe('must have a base-10 integer prefix');
  });
});

describe('numeric', () => {
  cases(numeric(8), [
    [undefined, 8],
    ['', 8],
    ['2.5', 2.5],
    ['0', 0],
    ['abc', 8],
    ['Infinity', 8],
  ]);
});

describe('positive', () => {
  cases(positive(10), [
    [undefined, 10],
    ['2.5', 2.5],
    ['0', 10],
    ['-1', 10],
    ['abc', 10],
  ]);
});

describe('bufferInteger', () => {
  describe('with fallback 100 and minimum 1', () => {
    cases(bufferInteger(100, 1), [
      [undefined, 100],
      ['50', 50],
      ['1', 1],
      ['0', 100],
      ['-3', 100],
      ['abc', 100],
    ]);
  });
});

describe('strings', () => {
  describe('orDefault', () => {
    cases(orDefault('1 minute'), [
      [undefined, '1 minute'],
      ['', '1 minute'],
      ['5 minutes', '5 minutes'],
      ['  ', '  '],
    ]);
  });

  describe('trimmedDefault', () => {
    cases(trimmedDefault('fallback'), [
      [undefined, 'fallback'],
      ['', 'fallback'],
      ['   ', 'fallback'],
      ['  value  ', 'value'],
    ]);
  });
});

describe('smtpInteger', () => {
  describe('with fallback 587', () => {
    cases(smtpInteger(587), [
      [undefined, 587],
      ['465', 465],
      ['65535', 65535],
      ['65536', 587],
      ['0', 587],
      ['-1', 587],
      ['abc', 587],
    ]);
  });
});

describe('fuelPrice', () => {
  cases(fuelPrice, [
    [undefined, 0],
    ['1.85', 1.85],
    ['0', 0],
    ['-1', 0],
    ['abc', 0],
  ]);
});

describe('clamped values', () => {
  describe('offlineMinutes', () => {
    cases(offlineMinutes, [
      [undefined, 10],
      ['15.4', 15],
      ['0.2', 1],
      ['5000', 1440],
      ['-1', 10],
      ['abc', 10],
    ]);
  });

  describe('cachePrecision', () => {
    cases(cachePrecision, [
      [undefined, 8],
      ['6', 6],
      ['2', 4],
      ['99', 12],
      ['abc', 8],
    ]);
  });

  describe('retentionDays', () => {
    cases(retentionDays, [
      [undefined, 7],
      ['30', 30],
      ['1.2', 2],
      ['0', 7],
      ['-5', 7],
      ['abc', 7],
    ]);
  });
});
