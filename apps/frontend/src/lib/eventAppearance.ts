/**
 * What an event type looks like, decided once.
 *
 * There were two answers to this and they had already disagreed. A badge in the
 * vehicle timeline drew harsh braking purple, while the same event on the trip
 * playback map drew it red; a fuel fill was cyan in one place and blue in the
 * other. Nothing was wrong with either table on its own — they were simply two
 * tables, and the product spoke about the same event in two voices.
 *
 * The two representations cannot be merged into one value: a badge wants
 * Tailwind classes so it follows the theme, and a MapLibre or canvas marker
 * wants a literal colour because a GL style cannot read a CSS variable. So the
 * decision is the hue, made once per event type, and each surface derives what
 * it needs from that.
 *
 * The hex values are read from `@routly/tokens` (the light theme, which is
 * what sits under a marker) rather than written out here, so a re-measured
 * token reaches the markers with the badges. They are still literals at the
 * point of use because a GL style cannot read a custom property, and they
 * still do not follow the theme: a marker sits on map tiles, not on a card,
 * and the tiles do not change with the interface mode.
 *
 * Neither representation is Tailwind's 500 shade. Those are built to sit on a
 * white page and none of them manages it — `yellow-500` measures 1.92:1 on a
 * card, `green-500` 2.28:1, `red-500` 3.76:1 — and having one fixed value per
 * hue means a badge that is faint in light mode shouts in dark. What each hue
 * resolves to is measured, per mode, in `@routly/tokens`.
 */

import tokensJson from '@routly/tokens/tokens.json';

type EventHue =
  | 'blue'
  | 'green'
  | 'red'
  | 'yellow'
  | 'cyan'
  | 'orange'
  | 'indigo'
  | 'purple'
  | 'gray'
  | 'teal'
  | 'amber'
  | 'sky';

const HUE_BADGE: Record<EventHue, string> = {
  blue: 'bg-event-blue/12 text-event-blue',
  green: 'bg-event-green/12 text-event-green',
  red: 'bg-event-red/12 text-event-red',
  yellow: 'bg-event-yellow/12 text-event-yellow',
  cyan: 'bg-event-cyan/12 text-event-cyan',
  orange: 'bg-event-orange/12 text-event-orange',
  indigo: 'bg-event-indigo/12 text-event-indigo',
  purple: 'bg-event-purple/12 text-event-purple',
  // The one hue with no colour in it: a stop is the absence of an event, and
  // the muted pair is what the rest of the interface already uses for that.
  gray: 'bg-muted text-muted-foreground',
  teal: 'bg-event-teal/12 text-event-teal',
  amber: 'bg-event-amber/12 text-event-amber',
  sky: 'bg-event-sky/12 text-event-sky',
};

const HUE_HEX: Record<EventHue, string> = {
  blue: tokensJson.light['event-blue'],
  green: tokensJson.light['event-green'],
  red: tokensJson.light['event-red'],
  yellow: tokensJson.light['event-yellow'],
  cyan: tokensJson.light['event-cyan'],
  orange: tokensJson.light['event-orange'],
  indigo: tokensJson.light['event-indigo'],
  purple: tokensJson.light['event-purple'],
  // The one hue with no colour in it: the light muted foreground, the same
  // neutral the badge pair already uses for it.
  gray: tokensJson.light['muted-foreground'],
  teal: tokensJson.light['event-teal'],
  amber: tokensJson.light['event-amber'],
  sky: tokensJson.light['event-sky'],
};

/**
 * Grouped by what the event is about, so a reader can tell a geofence event
 * from a driving one without reading the label.
 */
const EVENT_HUE: Record<string, EventHue> = {
  TRIP_START: 'blue',
  TRIP_END: 'green',
  SPEEDING_START: 'red',
  SPEEDING_END: 'red',
  IDLE_START: 'yellow',
  IDLE_END: 'yellow',
  FUEL_FILL: 'cyan',
  FUEL_DRAIN: 'orange',
  GEOFENCE_ENTER: 'indigo',
  GEOFENCE_EXIT: 'indigo',
  GEOFENCE_DWELL_MIN: 'indigo',
  GEOFENCE_DWELL_MAX: 'indigo',
  GEOFENCE_SPEEDING: 'indigo',
  HARSH_ACCELERATION: 'purple',
  HARSH_BRAKING: 'purple',
  HARSH_CORNERING: 'purple',
  STOP: 'gray',
  PARKING: 'gray',
  ENGINE_HOURS: 'teal',
  LOW_FUEL: 'amber',
  DRIVER_CHANGED: 'sky',
  // Retired types, coloured to match the events that replaced them.
  TRIP: 'blue',
  IDLE: 'yellow',
  SPEEDING: 'red',
};

/**
 * An operator can define their own event types in the admin screens, and those
 * will not be in the table above. A neutral appearance keeps them readable
 * instead of rendering an unstyled badge or an invisible marker.
 */
export const DEFAULT_EVENT_BADGE = 'bg-secondary text-muted-foreground';
const DEFAULT_EVENT_HEX = HUE_HEX.gray;

/** Tailwind classes for a badge. Follows the theme. */
export function eventBadgeClass(type: string): string {
  const hue = EVENT_HUE[type];
  return hue ? HUE_BADGE[hue] : DEFAULT_EVENT_BADGE;
}

/** A literal colour, for map and canvas markers that cannot read a token. */
export function eventMarkerHex(type: string): string {
  const hue = EVENT_HUE[type];
  return hue ? HUE_HEX[hue] : DEFAULT_EVENT_HEX;
}
