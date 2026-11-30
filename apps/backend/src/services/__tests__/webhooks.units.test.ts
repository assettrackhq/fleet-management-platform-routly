import { describe, expect, it } from 'vitest';
import { computeNextRetryAt, filterMatches } from '../webhooks/matching.js';
import {
  buildSignatureHeader,
  generateWebhookSecret,
  signPayload,
  verifySignature,
} from '../webhooks/signing.js';
import { maskSecret } from '../webhooks/WebhookSubscriptionService.js';

describe('webhook signing', () => {
  it('produces a stable HMAC-SHA256 for a known body+secret', () => {
    // Precomputed: HMAC_SHA256("hello", "secret") hex.
    const sig = signPayload('hello', 'secret');
    expect(sig).toBe('88aab3ede8d3adf94d26ab90d3bafd4a2083070c3bcce9c014ee04a443847c0b');
  });

  it('prefixes the header with sha256=', () => {
    expect(buildSignatureHeader('hello', 'secret')).toBe(
      `sha256=${signPayload('hello', 'secret')}`
    );
  });

  it('verifies a matching signature and rejects a tampered one', () => {
    const body = JSON.stringify({ a: 1 });
    const header = buildSignatureHeader(body, 'topsecret');
    expect(verifySignature(body, 'topsecret', header)).toBe(true);
    expect(verifySignature(`${body}x`, 'topsecret', header)).toBe(false);
    expect(verifySignature(body, 'wrong', header)).toBe(false);
  });

  it('generates unique whsec_-prefixed secrets', () => {
    const a = generateWebhookSecret();
    const b = generateWebhookSecret();
    expect(a).toMatch(/^whsec_[0-9a-f]{48}$/);
    expect(a).not.toBe(b);
  });
});

describe('filterMatches', () => {
  it('empty filter array matches ALL event types', () => {
    expect(filterMatches([], 'TRIP_START')).toBe(true);
    expect(filterMatches([], 'ANYTHING')).toBe(true);
  });

  it('non-array (defensive) is treated as match-all', () => {
    expect(filterMatches(null, 'TRIP_END')).toBe(true);
    expect(filterMatches(undefined, 'TRIP_END')).toBe(true);
  });

  it('specific filter matches a listed type', () => {
    expect(filterMatches(['TRIP_END', 'SPEEDING_START'], 'TRIP_END')).toBe(true);
  });

  it('specific filter does NOT match an unlisted type', () => {
    expect(filterMatches(['TRIP_END'], 'TRIP_START')).toBe(false);
  });

  it('ignores non-string entries', () => {
    expect(filterMatches([123, 'TRIP_END'], 'TRIP_END')).toBe(true);
    expect(filterMatches([123], 'TRIP_END')).toBe(false);
  });
});

describe('computeNextRetryAt backoff schedule', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  it('grows exponentially: 2^attemptCount minutes', () => {
    expect(computeNextRetryAt(1, 60, now).getTime() - now.getTime()).toBe(2 * 60_000);
    expect(computeNextRetryAt(2, 60, now).getTime() - now.getTime()).toBe(4 * 60_000);
    expect(computeNextRetryAt(3, 60, now).getTime() - now.getTime()).toBe(8 * 60_000);
    expect(computeNextRetryAt(4, 60, now).getTime() - now.getTime()).toBe(16 * 60_000);
  });

  it('caps at the configured maximum', () => {
    // 2^6 = 64 > cap 60 → clamps to 60 minutes.
    expect(computeNextRetryAt(6, 60, now).getTime() - now.getTime()).toBe(60 * 60_000);
    expect(computeNextRetryAt(10, 60, now).getTime() - now.getTime()).toBe(60 * 60_000);
  });
});

describe('maskSecret', () => {
  it('shows only the last 4 chars', () => {
    expect(maskSecret('whsec_abcdef1234')).toBe('••••1234');
  });
  it('fully masks short secrets', () => {
    expect(maskSecret('abc')).toBe('••••');
  });
});
