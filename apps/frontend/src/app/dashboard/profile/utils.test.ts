import { describe, expect, it } from 'vitest';
import { describeUserAgent, passwordProblem } from './utils';

/**
 * The two pieces of judgement on the profile page.
 *
 * Naming a session is what makes the list usable: someone deciding whether to
 * end a session recognises "Safari on iPhone", not a user agent string. And a
 * password is checked here before the server is asked, so the answer to an
 * obvious mistake is immediate rather than a round trip.
 */

describe('describing a session', () => {
  it('names the browser and the platform', () => {
    expect(
      describeUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
      )
    ).toBe('Chrome on macOS');

    expect(
      describeUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
      )
    ).toBe('Safari on iPhone');
  });

  it('is not fooled by the browsers that impersonate each other', () => {
    // Edge and Chrome both claim to be Safari, and Chrome; order decides.
    expect(
      describeUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0 Safari/537.36 Edg/139.0'
      )
    ).toBe('Edge on Windows');
  });

  it('recognises the mobile app, which is not a browser', () => {
    expect(describeUserAgent('Routly/1.0 (Expo; iOS 18.0)')).toBe('Routly mobile app');
  });

  it('says so plainly when it cannot tell', () => {
    expect(describeUserAgent(null)).toBe('Unrecognised device');
    expect(describeUserAgent('curl/8.4.0')).toBe('Unrecognised device');
  });
});

describe('checking a new password before asking the server', () => {
  it('accepts a change that makes sense', () => {
    expect(passwordProblem('old-password', 'a-better-one', 'a-better-one')).toBeNull();
  });

  it('wants the current password', () => {
    expect(passwordProblem('', 'a-better-one', 'a-better-one')).toMatch(/current password/i);
  });

  it('refuses one that is too short', () => {
    expect(passwordProblem('old-password', 'short', 'short')).toMatch(/at least 8/i);
  });

  it('refuses one that is not a change at all', () => {
    expect(passwordProblem('same-password', 'same-password', 'same-password')).toMatch(/same/i);
  });

  it('catches a typo in the repeat', () => {
    expect(passwordProblem('old-password', 'a-better-one', 'a-better-onf')).toMatch(
      /do not match/i
    );
  });
});
