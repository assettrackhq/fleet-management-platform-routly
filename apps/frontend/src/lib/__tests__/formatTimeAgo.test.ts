import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import i18n, { i18nReady } from '@/i18n';
import { formatDistance, formatTimeAgo } from '../formatters';
import { currentLocale, formatNumber } from '../locale';

/**
 * The fleet map draws a dot for a vehicle's last known position, and that
 * position can be months old — telemetry is kept for days, while the
 * latest-position view keeps one row per tracker for as long as the tracker has
 * existed. Undated, a six-month-old dot looks exactly like a live one.
 */

const now = new Date('2026-08-14T18:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatTimeAgo', () => {
  // Locales load on demand; a logic test has no setup file to wait for one.
  beforeAll(async () => {
    await i18nReady;
    await i18n.changeLanguage('en');
  });

  it('says nothing useful about the last few seconds', () => {
    expect(formatTimeAgo(ago(5 * SECOND), now)).toBe('just now');
    expect(formatTimeAgo(ago(59 * SECOND), now)).toBe('just now');
  });

  it('counts minutes, then hours, then days', () => {
    expect(formatTimeAgo(ago(3 * MINUTE), now)).toBe('3 min ago');
    expect(formatTimeAgo(ago(90 * MINUTE), now)).toBe('1 h ago');
    expect(formatTimeAgo(ago(3 * DAY), now)).toBe('3 d ago');
  });

  it('gives a date once a count of days stops meaning anything', () => {
    const result = formatTimeAgo(ago(190 * DAY), now);
    expect(result).not.toMatch(/ago/);
    expect(result).toMatch(/2026/);
  });

  it('treats a clock skew into the future as now, not as a negative age', () => {
    expect(formatTimeAgo(new Date(now.getTime() + 30 * SECOND), now)).toBe('just now');
  });

  it('returns nothing for a timestamp it cannot read', () => {
    expect(formatTimeAgo('not a date', now)).toBeNull();
  });
});

describe('in a Russian session', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('follows the interface language rather than the browser', async () => {
    await i18n.changeLanguage('ru');
    expect(currentLocale()).toBe('ru-RU');
    expect(formatTimeAgo(ago(30 * SECOND), now)).toBe('только что');
    expect(formatTimeAgo(ago(3 * MINUTE), now)).toBe('3 мин назад');
    expect(formatTimeAgo(ago(190 * DAY), now)).toMatch(/2026/);
    // Russian groups with a no-break space and uses a decimal comma.
    expect(formatNumber(1234.5)).toBe('1\u00a0234,5');
    expect(formatDistance(12.34)).toBe('12,3 км');
  });
});
