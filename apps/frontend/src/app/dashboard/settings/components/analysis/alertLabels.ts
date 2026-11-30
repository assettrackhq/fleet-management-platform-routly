/**
 * Turning what the server sends into what a person reads.
 *
 * Alert names and trigger fields arrive from the API, so neither can be checked
 * at compile time. The ones this product ships are listed here, which is what
 * lets a known key be handed to `t()` as the literal it has to be; anything an
 * installation has added of its own falls back to a readable version of the key
 * rather than to a blank label.
 */

import { SYSTEM_EVENT_TYPE_SLUGS } from '@routly/shared';

/**
 * The alert types the demo configures beyond the seed. They are the demo
 * fleet's own, not shipped, but the demo is where most people first read this
 * page, so they get a label too.
 */
const DEMO_ALERTS = ['trip_start', 'trip_end', 'engine_overheat'] as const;

/**
 * The alert types this product ships, which the locale files therefore name.
 * An alert is an event type and carries its slug, so this is the seed's list.
 */
export const KNOWN_ALERTS = [...SYSTEM_EVENT_TYPE_SLUGS, ...DEMO_ALERTS] as const;

export function isKnownAlert(slug: string): slug is (typeof KNOWN_ALERTS)[number] {
  return (KNOWN_ALERTS as readonly string[]).includes(slug);
}

/**
 * The trigger fields the locale files carry a translation for.
 *
 * Listed rather than derived because the keys arrive from the server at
 * runtime: this is what lets a known key be handed to `t()` as the literal it
 * has to be, and an unknown one take the fallback below.
 */
const KNOWN_TRIGGER_FIELDS = [
  'value',
  'min',
  'max',
  'inRange',
  'minDuration',
  'maxDuration',
  'minChange',
  'maxInterval',
  'minDwell',
  'inputNumber',
] as const;

type KnownTriggerField = (typeof KNOWN_TRIGGER_FIELDS)[number];

export function isKnownTriggerField(key: string): key is KnownTriggerField {
  return (KNOWN_TRIGGER_FIELDS as readonly string[]).includes(key);
}

/** The last camel-cased word, which is where the unit hides. */
export function trailingWord(key: string): string {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' ');
  return (words[words.length - 1] ?? '').toLowerCase();
}

/**
 * The fallback, for a trigger field no locale names.
 *
 * Splitting on case and lowercasing the rest gets most of the way there and
 * then ruins the units: "Speed limit kmh", "Deceleration ms2". The notation is
 * language-neutral, so it is written out here rather than translated.
 */
const FALLBACK_UNITS: Record<string, string> = {
  kmh: 'km/h',
  ms2: 'm/s²',
  sec: 's',
  ms: 'ms',
  liters: 'L',
  litres: 'L',
  rpm: 'rpm',
  percent: '%',
  km: 'km',
  c: '°C',
};
/** Trailing words that name a unit, mapped to the key that translates it. */
export const UNIT_KEYS = {
  kmh: 'kmh',
  ms2: 'ms2',
  sec: 'sec',
  liters: 'liters',
  litres: 'liters',
  rpm: 'rpm',
  percent: 'percent',
  km: 'km',
  c: 'celsius',
} as const;

export function humanise(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .split(' ')
    .filter(Boolean);

  const last = words[words.length - 1];
  const unit = last ? FALLBACK_UNITS[last.toLowerCase()] : undefined;
  const labelWords = unit ? words.slice(0, -1) : words;

  const label = labelWords
    .map((word, index) => (index === 0 ? capitalise(word) : word.toLowerCase()))
    .join(' ');

  return unit ? `${label} (${unit})` : label;
}

function capitalise(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}
