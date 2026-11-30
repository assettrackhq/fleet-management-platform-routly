import { describe, expect, it } from 'vitest';
import { resolveTrustProxy, trustProxyNotice } from '../trustProxy.js';

describe('resolveTrustProxy', () => {
  it('trusts only private peers when nothing is configured', () => {
    // The header is believed when the machine we are talking to is nginx on the
    // same host or in the compose network, and ignored when the connection came
    // off the internet. `true` believed everyone, which is how a forged
    // X-Forwarded-For gave every request its own rate-limit bucket.
    expect(resolveTrustProxy(undefined)).toBe('loopback, linklocal, uniquelocal');
    expect(resolveTrustProxy('')).toBe('loopback, linklocal, uniquelocal');
    expect(resolveTrustProxy('   ')).toBe('loopback, linklocal, uniquelocal');
  });

  it('takes the two absolutes', () => {
    expect(resolveTrustProxy('false')).toBe(false);
    expect(resolveTrustProxy('0')).toBe(false);
    expect(resolveTrustProxy('true')).toBe(true);
    expect(resolveTrustProxy('TRUE')).toBe(true);
  });

  it('refuses a bare integer, which Fastify 5.12 voids into trusting nobody', () => {
    // Passing the number straight through would leave `request.ip` as the
    // direct peer behind nginx, silently unkeying the rate limiter. The
    // resolver itself stays silent; buildApp emits the notice via fastify.log.
    expect(resolveTrustProxy('1')).toBe('loopback, linklocal, uniquelocal');
    expect(resolveTrustProxy('2')).toBe('loopback, linklocal, uniquelocal');
    expect(trustProxyNotice('2')).toContain('TRUST_PROXY=2 is a hop count');
  });

  it('says nothing when there is nothing to warn about', () => {
    expect(trustProxyNotice(undefined)).toBeNull();
    expect(trustProxyNotice('')).toBeNull();
    expect(trustProxyNotice('true')).toBeNull();
    expect(trustProxyNotice('10.0.0.1')).toBeNull();
  });

  it('does not mistake an address for a hop count', () => {
    // `Number('10.0.0.1')` is NaN, but a looser parse would read the leading
    // digits as 10 and silently trust ten hops.
    expect(resolveTrustProxy('10.0.0.1')).toBe('10.0.0.1');
    expect(resolveTrustProxy('10.0.0.0/8, 127.0.0.1')).toBe('10.0.0.0/8, 127.0.0.1');
    expect(resolveTrustProxy('loopback')).toBe('loopback');
  });
});
