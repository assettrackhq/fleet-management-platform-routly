import tokensJson from '@routly/tokens/tokens.json';

/**
 * What an active state looks like, from its token name.
 *
 * The backend stores the display color as a semantic token (`event-green`,
 * `warning`, `muted`) so both themes resolve it. Badges read the token as a
 * Tailwind class and follow the theme; map and canvas markers cannot read a
 * custom property, so they take the light value beside it. One table, so the
 * preview in Event setup, the markers and the badges cannot drift apart.
 */

const BADGE: Record<string, string> = {
  muted: 'bg-muted text-muted-foreground',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/12 text-warning',
  error: 'bg-error/12 text-error',
  info: 'bg-info/12 text-info',
  'event-green': 'bg-event-green/12 text-event-green',
  'event-yellow': 'bg-event-yellow/12 text-event-yellow',
  'event-red': 'bg-event-red/12 text-event-red',
  'event-indigo': 'bg-event-indigo/12 text-event-indigo',
  'event-blue': 'bg-event-blue/12 text-event-blue',
  'event-orange': 'bg-event-orange/12 text-event-orange',
  'event-purple': 'bg-event-purple/12 text-event-purple',
  'event-teal': 'bg-event-teal/12 text-event-teal',
  'event-amber': 'bg-event-amber/12 text-event-amber',
  'event-sky': 'bg-event-sky/12 text-event-sky',
  'event-cyan': 'bg-event-cyan/12 text-event-cyan',
};

const HEX_OVERRIDES: Record<string, string> = {
  // A marker painted `muted` would disappear into the basemap; the text tone
  // is the grey that reads on it.
  muted: 'muted-foreground',
};

/** Every token the Display tab offers. */
export const STATE_TOKENS = [
  'event-green',
  'event-yellow',
  'event-red',
  'event-indigo',
  'event-blue',
  'event-orange',
  'event-purple',
  'event-teal',
  'event-amber',
  'event-sky',
  'event-cyan',
  'success',
  'warning',
  'error',
  'info',
  'muted',
] as const;

export function stateBadgeClass(token: string | null | undefined): string {
  if (!token) return 'bg-secondary text-muted-foreground';
  // Literal classes, not templates: Tailwind only generates what it can read.
  return BADGE[token] ?? 'bg-secondary text-muted-foreground';
}

/**
 * The state's tone as a text colour alone, for a mark that paints itself
 * with `bg-current` — a dot in a row too dense for a chip.
 */
export function stateTextClass(token: string | null | undefined): string {
  return (
    stateBadgeClass(token)
      .split(' ')
      .find((name) => name.startsWith('text-')) ?? 'text-muted-foreground'
  );
}

/** The light value for markers that cannot read a token. */
export function stateTokenHex(token: string | null | undefined): string {
  if (!token) return '#7d7d7d';
  const light = tokensJson.light as Record<string, string>;
  const key = HEX_OVERRIDES[token] ?? token;
  const hex = light[key];
  return typeof hex === 'string' && hex.startsWith('#') ? hex : '#7d7d7d';
}
