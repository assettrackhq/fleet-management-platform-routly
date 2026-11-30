import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashOAuthToken, loadOAuthConfig } from '../config.js';

/**
 * Every URL an agent is told comes from PUBLIC_URL, so a wrong one is a
 * deployment where discovery points somewhere that is not Routly. These are
 * the cases where the boot refuses rather than advertising it.
 */

describe('PUBLIC_URL', () => {
  it('turns OAuth off when unset', () => {
    expect(loadOAuthConfig({})).toBeNull();
    expect(loadOAuthConfig({ PUBLIC_URL: '  ' })).toBeNull();
  });

  it('derives the resource, the issuer and the metadata URL from the origin', () => {
    expect(loadOAuthConfig({ PUBLIC_URL: 'https://fms.example.com/' })).toEqual({
      publicUrl: 'https://fms.example.com',
      resource: 'https://fms.example.com/api',
      issuer: 'https://fms.example.com/api/auth',
      resourceMetadataUrl: 'https://fms.example.com/.well-known/oauth-protected-resource/api',
    });
  });

  it('allows plain http only on a developer’s own machine', () => {
    expect(loadOAuthConfig({ PUBLIC_URL: 'http://localhost:3000' })?.resource).toBe(
      'http://localhost:3000/api'
    );
    expect(() => loadOAuthConfig({ PUBLIC_URL: 'http://fms.example.com' })).toThrow(/https/);
  });

  it('refuses a path, because /api is appended to it', () => {
    expect(() => loadOAuthConfig({ PUBLIC_URL: 'https://fms.example.com/api' })).toThrow(/origin/);
  });

  it('refuses something that is not a URL', () => {
    expect(() => loadOAuthConfig({ PUBLIC_URL: 'fms.example.com' })).toThrow(/not a URL/);
  });
});

describe('the token digest', () => {
  it('is unpadded base64url SHA-256, what the provider stores by default', () => {
    const expected = createHash('sha256').update('abc').digest('base64').replace(/=+$/, '');
    expect(hashOAuthToken('abc')).toBe(expected.replace(/\+/g, '-').replace(/\//g, '_'));
  });
});

describe('the 401 challenge', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function challengeWith(publicUrl: string | undefined) {
    vi.stubEnv('PUBLIC_URL', publicUrl ?? '');
    vi.resetModules();
    return (await import('../challenge.js')).bearerChallenge;
  }

  it('points an unauthenticated client at the resource metadata', async () => {
    const bearerChallenge = await challengeWith('https://fms.example.com');
    expect(bearerChallenge({ headers: {} })).toBe(
      'Bearer resource_metadata="https://fms.example.com/.well-known/oauth-protected-resource/api"'
    );
  });

  it('says invalid_token when a bearer token was refused', async () => {
    const bearerChallenge = await challengeWith('https://fms.example.com');
    expect(bearerChallenge({ headers: { authorization: 'Bearer routly_at_x' } })).toMatch(
      /, error="invalid_token"$/
    );
  });

  it('is absent when OAuth is off', async () => {
    const bearerChallenge = await challengeWith(undefined);
    expect(bearerChallenge({ headers: {} })).toBeNull();
  });
});
