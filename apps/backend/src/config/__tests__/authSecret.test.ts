import { afterEach, describe, expect, it } from 'vitest';
import { getConfig } from '../env.js';

const saved = { NODE_ENV: process.env.NODE_ENV, SECRET: process.env.BETTER_AUTH_SECRET };

function load(nodeEnv: string, secret: string | undefined) {
  process.env.NODE_ENV = nodeEnv;
  if (secret === undefined) delete process.env.BETTER_AUTH_SECRET;
  else process.env.BETTER_AUTH_SECRET = secret;
  return () => getConfig();
}

afterEach(() => {
  process.env.NODE_ENV = saved.NODE_ENV;
  if (saved.SECRET === undefined) delete process.env.BETTER_AUTH_SECRET;
  else process.env.BETTER_AUTH_SECRET = saved.SECRET;
});

describe('BETTER_AUTH_SECRET in production', () => {
  it('refuses to load without a secret', () => {
    expect(load('production', undefined)).toThrow(/BETTER_AUTH_SECRET: required in production/);
    expect(load('production', '   ')).toThrow(/BETTER_AUTH_SECRET: required in production/);
  });

  it.each([
    'change_me_in_production',
    'change-me-to-a-random-secret',
    'generate_with_openssl_rand_hex_32',
    'better-auth-secret-12345678901234567890',
    'change_me_this_is_long_enough_to_pass_the_length_rule',
  ])('refuses the published placeholder %s', (secret) => {
    expect(load('production', secret)).toThrow(/BETTER_AUTH_SECRET: is a published placeholder/);
  });

  it('refuses a secret shorter than 32 characters', () => {
    expect(load('production', 'a'.repeat(31))).toThrow(/at least 32 characters/);
  });

  it('names the fix in the error', () => {
    expect(load('production', undefined)).toThrow(/openssl rand -hex 32/);
  });

  it('accepts a generated secret', () => {
    // Low entropy keeps secret scanners quiet; only the length matters here.
    const secret = 's'.repeat(64);
    expect(load('production', secret)().BETTER_AUTH_SECRET).toBe(secret);
  });
});

describe('BETTER_AUTH_SECRET outside production', () => {
  it.each(['development', 'test'])('accepts a missing or short secret under %s', (nodeEnv) => {
    expect(load(nodeEnv, undefined)().BETTER_AUTH_SECRET).toBeUndefined();
    expect(load(nodeEnv, 'integration-secret')().BETTER_AUTH_SECRET).toBe('integration-secret');
  });
});
