import { describe, expect, it } from 'vitest';
import { registerBody } from '../deviceTokens/index.js';

describe('registerBody (device push registration)', () => {
  it('accepts a token in the APNs/FCM/browser range with a known platform', () => {
    const parsed = registerBody.parse({ token: 'ExponentPushToken[abc123xy]', platform: 'IOS' });
    expect(parsed.platform).toBe('IOS');
  });

  it('rejects tokens shorter than 8 characters', () => {
    expect(() => registerBody.parse({ token: 'short', platform: 'WEB' })).toThrow();
  });

  it('rejects tokens longer than 512 characters', () => {
    expect(() => registerBody.parse({ token: 'x'.repeat(513), platform: 'ANDROID' })).toThrow();
  });

  it('rejects an unknown platform', () => {
    expect(() =>
      registerBody.parse({ token: 'ExponentPushToken[abc123xy]', platform: 'PAGER' })
    ).toThrow();
  });
});
