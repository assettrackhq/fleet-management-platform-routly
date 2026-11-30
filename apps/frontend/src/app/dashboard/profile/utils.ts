import i18n from '@/i18n';

/**
 * Naming a session so its owner can recognise it.
 *
 * A user agent string is not something to show a person, and "unknown device"
 * is not enough to decide whether a session is theirs. Browser and platform is
 * what someone actually recognises: "Chrome on macOS" against "Safari on
 * iPhone" is the difference between their laptop and a session worth ending.
 */

const BROWSERS: [RegExp, string][] = [
  [/\bEdg(e|A|iOS)?\//, 'Edge'],
  [/\bOPR\/|\bOpera\b/, 'Opera'],
  [/\bFirefox\/|\bFxiOS\//, 'Firefox'],
  [/\bChrome\/|\bCriOS\//, 'Chrome'],
  [/\bSafari\//, 'Safari'],
];

const PLATFORMS: [RegExp, string][] = [
  [/\biPhone\b/, 'iPhone'],
  [/\biPad\b/, 'iPad'],
  [/\bAndroid\b/, 'Android'],
  [/\bMac OS X\b|\bMacintosh\b/, 'macOS'],
  [/\bWindows\b/, 'Windows'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bLinux\b/, 'Linux'],
];

function match(pairs: [RegExp, string][], value: string): string | null {
  for (const [pattern, label] of pairs) {
    if (pattern.test(value)) return label;
  }
  return null;
}

export function describeUserAgent(userAgent: string | null | undefined): string {
  if (!userAgent) return i18n.t('profile.unrecognisedDevice');

  // The mobile app identifies itself rather than pretending to be a browser.
  if (/\bRoutly\b/i.test(userAgent) || /\bExpo\b/i.test(userAgent)) {
    return i18n.t('profile.mobileApp');
  }

  const browser = match(BROWSERS, userAgent);
  const platform = match(PLATFORMS, userAgent);

  if (browser && platform) return i18n.t('profile.browserOnPlatform', { browser, platform });
  return browser ?? platform ?? i18n.t('profile.unrecognisedDevice');
}

/** How a password is judged before the server is asked. */
export const MIN_PASSWORD_LENGTH = 8;

export function passwordProblem(
  current: string,
  next: string,
  confirmation: string
): string | null {
  if (!current) return i18n.t('profile.enterCurrentPassword');
  if (next.length < MIN_PASSWORD_LENGTH) {
    return i18n.t('profile.newPasswordMinLength', { min: MIN_PASSWORD_LENGTH });
  }
  if (next === current) return i18n.t('profile.newPasswordSame');
  if (next !== confirmation) return i18n.t('profile.newPasswordsMismatch');
  return null;
}
