import { describe, expect, it } from 'vitest';
import { EMAIL_SHAPE, MIN_PASSWORD_LENGTH, validateEmail, validatePassword } from '../authForm';

/**
 * The sign-in validation contract both login screens share. The floors had
 * already diverged in what counts as missing; these pin the one reading.
 */
describe('validateEmail', () => {
  it('requires something', () => {
    expect(validateEmail('')).toBe('required');
    expect(validateEmail('   ')).toBe('required');
  });

  it('rejects the typo you can see without asking the server', () => {
    expect(validateEmail('not-an-email')).toBe('invalid');
    expect(validateEmail('a@b')).toBe('invalid');
  });

  it('accepts a shaped address', () => {
    expect(validateEmail('you@company.com')).toBeNull();
    expect(validateEmail('  you@company.com  ')).toBeNull();
  });

  it('shares the shape both screens compile against', () => {
    expect(EMAIL_SHAPE.test('you@company.com')).toBe(true);
  });
});

describe('validatePassword', () => {
  it('requires something', () => {
    expect(validatePassword('')).toBe('required');
  });

  it(`rejects below Better Auth's floor of ${MIN_PASSWORD_LENGTH}`, () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8);
    expect(validatePassword('short')).toBe('too-short');
  });

  it('accepts the floor', () => {
    expect(validatePassword('long-enough')).toBeNull();
  });
});
