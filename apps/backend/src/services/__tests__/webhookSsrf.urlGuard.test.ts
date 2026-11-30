import { beforeEach, describe, expect, it } from 'vitest';
import { isBlockedAddress } from '../webhooks/ipRanges.js';
import { assertPublicWebhookUrl, BlockedWebhookUrlError } from '../webhooks/urlGuard.js';

describe('urlGuard.isBlockedAddress', () => {
  it('blocks IPv4 loopback / private / link-local / CGNAT / unspecified', () => {
    expect(isBlockedAddress('127.0.0.1')).toBe(true);
    expect(isBlockedAddress('127.55.1.9')).toBe(true);
    expect(isBlockedAddress('10.0.0.5')).toBe(true);
    expect(isBlockedAddress('172.16.0.1')).toBe(true);
    expect(isBlockedAddress('172.31.255.255')).toBe(true);
    expect(isBlockedAddress('192.168.1.1')).toBe(true);
    expect(isBlockedAddress('169.254.169.254')).toBe(true); // cloud metadata
    expect(isBlockedAddress('100.64.0.1')).toBe(true); // CGNAT
    expect(isBlockedAddress('0.0.0.0')).toBe(true);
    expect(isBlockedAddress('255.255.255.255')).toBe(true);
  });

  it('allows public IPv4', () => {
    expect(isBlockedAddress('1.1.1.1')).toBe(false);
    expect(isBlockedAddress('8.8.8.8')).toBe(false);
    expect(isBlockedAddress('172.32.0.1')).toBe(false); // just outside 172.16/12
    expect(isBlockedAddress('100.63.255.255')).toBe(false); // just outside CGNAT
  });

  it('blocks IPv6 loopback / unspecified / link-local / unique-local', () => {
    expect(isBlockedAddress('::1')).toBe(true);
    expect(isBlockedAddress('::')).toBe(true);
    expect(isBlockedAddress('fe80::1')).toBe(true); // link-local
    expect(isBlockedAddress('fc00::1')).toBe(true); // unique-local
    expect(isBlockedAddress('fd12:3456::1')).toBe(true); // unique-local
  });

  it('blocks IPv4-mapped IPv6 that wraps a private v4', () => {
    expect(isBlockedAddress('::ffff:127.0.0.1')).toBe(true);
    expect(isBlockedAddress('::ffff:169.254.169.254')).toBe(true);
    expect(isBlockedAddress('::ffff:10.0.0.1')).toBe(true);
  });

  it('allows public IPv6 and IPv4-mapped public v4', () => {
    expect(isBlockedAddress('2606:4700:4700::1111')).toBe(false);
    expect(isBlockedAddress('::ffff:8.8.8.8')).toBe(false);
  });

  it('treats non-IP input as blocked (fail closed)', () => {
    expect(isBlockedAddress('not-an-ip')).toBe(true);
    expect(isBlockedAddress('')).toBe(true);
  });
});

describe('urlGuard.assertPublicWebhookUrl (stubbed DNS)', () => {
  const lookupTo =
    (...addresses: string[]) =>
    async () =>
      addresses.map((address) => ({ address })) as never;

  beforeEach(() => {
    delete process.env.WEBHOOK_ALLOW_PRIVATE_TARGETS;
  });

  it('rejects non-http(s) protocols', async () => {
    await expect(assertPublicWebhookUrl('ftp://example.com')).rejects.toBeInstanceOf(
      BlockedWebhookUrlError
    );
  });

  it('rejects URLs with embedded credentials', async () => {
    await expect(
      assertPublicWebhookUrl('https://user:pass@example.com', lookupTo('1.1.1.1'))
    ).rejects.toThrow(/credentials/i);
  });

  it('rejects an IP-literal host in a blocked range without DNS', async () => {
    await expect(
      assertPublicWebhookUrl('http://169.254.169.254/latest/meta-data/')
    ).rejects.toThrow(/blocked/i);
    await expect(assertPublicWebhookUrl('http://127.0.0.1:6379')).rejects.toThrow(/blocked/i);
    await expect(assertPublicWebhookUrl('http://[::1]:8123')).rejects.toThrow(/blocked/i);
  });

  it('rejects a public hostname that resolves to a private address', async () => {
    await expect(
      assertPublicWebhookUrl('https://rebind.example.com', lookupTo('10.0.0.5'))
    ).rejects.toThrow(/blocked/i);
  });

  it('rejects when ANY resolved address is blocked', async () => {
    await expect(
      assertPublicWebhookUrl('https://mixed.example.com', lookupTo('1.1.1.1', '127.0.0.1'))
    ).rejects.toThrow(/blocked/i);
  });

  it('allows a hostname that resolves only to public addresses', async () => {
    await expect(
      assertPublicWebhookUrl('https://good.example.com', lookupTo('8.8.8.8'))
    ).resolves.toBeUndefined();
  });

  it('honors the WEBHOOK_ALLOW_PRIVATE_TARGETS escape hatch', async () => {
    process.env.WEBHOOK_ALLOW_PRIVATE_TARGETS = 'true';
    await expect(
      assertPublicWebhookUrl('http://127.0.0.1:6379', lookupTo('127.0.0.1'))
    ).resolves.toBeUndefined();
  });
});
