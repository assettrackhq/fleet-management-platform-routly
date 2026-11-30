import type { FastifyRequest } from 'fastify';
import { describe, expect, it } from 'vitest';
import { API_KEY_PREFIX, hashApiKey, hashesMatch, mintApiKey, readApiKeyHeader } from '../token.js';

/**
 * A credential is only as good as the places it refuses to appear.
 *
 * The cases below are the ways this can be quietly wrong: a token that is
 * guessable, a stored fragment that gives too much away, a digest comparison
 * that leaks where it stopped, and — the one that would break sign-in for
 * every browser — a reader that swallows a Better Auth session token because
 * it also arrives as `Authorization: Bearer`.
 */

const headers = (h: Record<string, string>) => ({ headers: h }) as unknown as FastifyRequest;

describe('minting', () => {
  it('produces a recognisable, unguessable token', () => {
    const a = mintApiKey();
    const b = mintApiKey();

    expect(a.token.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(a.token).not.toBe(b.token);
    // 32 bytes, base64url: 43 characters after the prefix.
    expect(a.token.length - API_KEY_PREFIX.length).toBe(43);
  });

  it('keeps nothing that could reconstruct the secret', () => {
    const { token, hash, prefix } = mintApiKey();

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
    expect(token.startsWith(prefix)).toBe(true);
    // The displayed fragment is the prefix plus eight characters, and no more.
    expect(prefix.length).toBe(API_KEY_PREFIX.length + 8);
  });

  it('hashes the same token to the same digest, and a different one not', () => {
    const { token, hash } = mintApiKey();

    expect(hashApiKey(token)).toBe(hash);
    expect(hashApiKey(`${token}x`)).not.toBe(hash);
  });
});

describe('comparing digests', () => {
  it('matches a digest with itself and rejects anything else', () => {
    const digest = hashApiKey('rk_whatever');

    expect(hashesMatch(digest, digest)).toBe(true);
    expect(hashesMatch(digest, hashApiKey('rk_whatever-else'))).toBe(false);
  });

  it('refuses a malformed or empty digest rather than throwing', () => {
    const digest = hashApiKey('rk_whatever');

    // timingSafeEqual throws on a length mismatch; callers get false instead.
    expect(hashesMatch(digest, 'abcd')).toBe(false);
    expect(hashesMatch('', '')).toBe(false);
  });
});

describe('reading the header', () => {
  it('takes the token from either header the ecosystem uses', () => {
    const { token } = mintApiKey();

    expect(readApiKeyHeader(headers({ authorization: `Bearer ${token}` }))).toBe(token);
    expect(readApiKeyHeader(headers({ 'x-api-key': token }))).toBe(token);
  });

  it('leaves a session token alone', () => {
    // This is the one that matters: every browser request carries a bearer
    // token that is NOT ours, and claiming it would answer 401 to everybody.
    expect(readApiKeyHeader(headers({ authorization: 'Bearer eyJhbGciOi.session' }))).toBeNull();
    expect(readApiKeyHeader(headers({ 'x-api-key': 'not-ours' }))).toBeNull();
    expect(readApiKeyHeader(headers({}))).toBeNull();
  });

  it('ignores an authorization header that is not a bearer at all', () => {
    expect(readApiKeyHeader(headers({ authorization: 'Basic cm9vdDpyb290' }))).toBeNull();
  });
});
