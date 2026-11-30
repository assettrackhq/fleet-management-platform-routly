import { describe, expect, it } from 'vitest';
import { expectsImei, isValidImei } from '../imei.js';

describe('IMEI identity', () => {
  it.each([
    ['490154203237518', true],
    ['356938035643809', true],
    ['490154203237519', false],
    ['49015420323751', false],
    ['4901542032375180', false],
    ['49015420323751x', false],
    [' 490154203237518', false],
    ['', false],
  ])('validates %s against the IMEI contract', (ident, valid) => {
    expect(isValidImei(ident)).toBe(valid);
  });

  it('recognizes catalogue protocol and vendor without guessing custom identities', () => {
    expect(expectsImei({ vendor: 'Teltonika' })).toBe(true);
    expect(expectsImei({ vendor: 'Reseller', protocol: 'queclink' })).toBe(true);
    expect(expectsImei({ vendor: 'Custom', protocol: 'custom' })).toBe(false);
    expect(expectsImei(null)).toBe(false);
  });
});
