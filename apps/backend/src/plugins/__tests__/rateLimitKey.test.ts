import { describe, expect, it } from 'vitest';
import { buildRateLimitKey } from '../rateLimit.js';

/**
 * Who a request is charged to.
 *
 * The limit used to be keyed by IP alone, which charges a whole office to one
 * bucket: everyone behind a single NAT shared 100 requests a minute, and the
 * fleet screen polls several times a minute per open tab.
 */

type FakeRequest = { url: string; ip: string; headers: Record<string, string> };

const request = (over: Partial<FakeRequest> = {}): FakeRequest => ({
  url: '/v1/vehicles',
  ip: '203.0.113.10',
  headers: {},
  ...over,
});

describe('rate limit key', () => {
  it('separates two sessions arriving from the same address', () => {
    const shared = { ip: '203.0.113.10' };
    const alice = buildRateLimitKey(
      request({ ...shared, headers: { cookie: 'routly.session_token=alice-token' } })
    );
    const bob = buildRateLimitKey(
      request({ ...shared, headers: { cookie: 'routly.session_token=bob-token' } })
    );

    expect(alice).not.toBe(bob);
  });

  it('never puts the credential itself in the key', () => {
    const key = buildRateLimitKey(
      request({ headers: { authorization: 'Bearer super-secret-token' } })
    );

    expect(key).not.toContain('super-secret-token');
    expect(key).toMatch(/^api:s:[A-Za-z0-9_-]+$/);
  });

  it('falls back to the address when nothing identifies the caller', () => {
    expect(buildRateLimitKey(request())).toBe('api:ip:203.0.113.10');
  });

  it('gives the same caller the same bucket every time', () => {
    const headers = { cookie: 'routly.session_token=alice-token' };
    expect(buildRateLimitKey(request({ headers }))).toBe(buildRateLimitKey(request({ headers })));
  });

  it('keeps admin, webhook and api budgets apart', () => {
    const headers = { cookie: 'routly.session_token=alice-token' };
    const api = buildRateLimitKey(request({ url: '/v1/vehicles', headers }));
    const admin = buildRateLimitKey(request({ url: '/v1/admin/users', headers }));

    expect(api.startsWith('api:')).toBe(true);
    expect(admin.startsWith('admin:')).toBe(true);
  });

  it('gives an API key its own bucket in either header, never the key itself', () => {
    const token = 'rk_change_me_abc123';
    const viaHeader = buildRateLimitKey(request({ headers: { 'x-api-key': token } }));
    const viaBearer = buildRateLimitKey(request({ headers: { authorization: `Bearer ${token}` } }));

    expect(viaHeader).toMatch(/^api:k:[A-Za-z0-9_-]+$/);
    expect(viaHeader).toBe(viaBearer);
    expect(viaHeader).not.toContain(token);
  });

  it('separates two API keys behind the same egress address', () => {
    const one = buildRateLimitKey(request({ headers: { 'x-api-key': 'rk_one' } }));
    const two = buildRateLimitKey(request({ headers: { 'x-api-key': 'rk_two' } }));

    expect(one).not.toBe(two);
  });

  it('charges an API key, not the browser session riding along with it', () => {
    const key = buildRateLimitKey(
      request({ headers: { 'x-api-key': 'rk_one', cookie: 'routly.session_token=alice' } })
    );

    expect(key.startsWith('api:k:')).toBe(true);
  });

  it('buckets an OAuth access token by its hash', () => {
    const key = buildRateLimitKey(
      request({ headers: { authorization: 'Bearer oauth-access-token-xyz' } })
    );

    expect(key).toMatch(/^api:s:[A-Za-z0-9_-]+$/);
    expect(key).not.toContain('oauth-access-token-xyz');
  });

  it('keys webhooks by address — a provider carries no session', () => {
    const key = buildRateLimitKey(
      request({ url: '/webhook/flespi', headers: { authorization: 'Bearer provider-token' } })
    );

    expect(key).toBe('webhook:ip:203.0.113.10');
  });
});
