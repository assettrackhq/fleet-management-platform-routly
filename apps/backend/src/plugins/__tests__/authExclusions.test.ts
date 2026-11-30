import { describe, expect, it } from 'vitest';
import { isExcludedPath } from '../../lib/authExclusions.js';

/**
 * Which URLs run without a session.
 *
 * The rule that decides whether anything in this product is public, and it had
 * no test at all — it lived as a closure inside the plugin. The cases that
 * matter are the near misses: a path that merely starts with the same letters
 * is not the same path, and a subtree of an excluded prefix is.
 */

const EXCLUDED = ['/health', '/webhook', '/docs', '/auth', '/v1/auth/providers'];

describe('a path that is public', () => {
  it('matches exactly', () => {
    expect(isExcludedPath('/health', EXCLUDED)).toBe(true);
  });

  it('matches its subtree, which is what makes /auth cover Better Auth', () => {
    expect(isExcludedPath('/auth/sign-in/email', EXCLUDED)).toBe(true);
    expect(isExcludedPath('/webhook/flespi', EXCLUDED)).toBe(true);
  });

  it('matches with a query string, because that is the same path', () => {
    expect(isExcludedPath('/health?probe=1', EXCLUDED)).toBe(true);
  });

  it('covers the sign-in page’s provider list', () => {
    // Asked before there is a session, which is the whole reason it is here.
    expect(isExcludedPath('/v1/auth/providers', EXCLUDED)).toBe(true);
  });
});

describe('a path that is not', () => {
  it('is not made public by sharing a prefix', () => {
    // The near miss that matters: `/authority` is not under `/auth`.
    expect(isExcludedPath('/authority', EXCLUDED)).toBe(false);
    expect(isExcludedPath('/healthz', EXCLUDED)).toBe(false);
  });

  it('leaves the rest of the API alone', () => {
    for (const url of ['/v1/vehicles', '/v1/auth', '/v1/admin/users', '/']) {
      expect(isExcludedPath(url, EXCLUDED), url).toBe(false);
    }
  });

  it('is nothing at all when the list is empty', () => {
    expect(isExcludedPath('/health', [])).toBe(false);
  });
});
