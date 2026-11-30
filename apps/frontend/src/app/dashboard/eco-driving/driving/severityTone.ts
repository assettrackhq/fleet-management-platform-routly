/**
 * One hue per violation severity, from the semantic tokens: green, yellow,
 * orange, red. `warning` is not among them — in the light theme it is the
 * same brown as `event-orange`, which is how Medium and High came to look
 * alike on the map.
 */
const TONE: Record<string, { dot: string; token: string; fallback: string }> = {
  LOW: { dot: 'bg-success', token: '--success', fallback: '#2f7d4f' },
  MEDIUM: { dot: 'bg-event-yellow', token: '--event-yellow', fallback: '#7a6a00' },
  HIGH: { dot: 'bg-event-orange', token: '--event-orange', fallback: '#a54c00' },
  CRITICAL: { dot: 'bg-error', token: '--error', fallback: '#c0362c' },
};

/** Clusters and anything the API calls by a severity this screen does not know. */
const OTHER = { dot: 'bg-info', token: '--info', fallback: '#3e64b9' };

const toneOf = (severity: string) => TONE[severity] ?? OTHER;

/** The dot beside a severity in the legend and the side list. */
export function severityDotClass(severity: string): string {
  return toneOf(severity).dot;
}

/**
 * A token as a colour MapLibre can paint. The canvas cannot read a CSS
 * variable, and the tokens are `oklch()`, which MapLibre does not parse, so
 * the browser resolves it: a pixel filled with the token, read back as RGB.
 * Falls back to a fixed colour where there is no canvas (tests, SSR).
 */
function resolveToken(token: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const ctx = value ? document.createElement('canvas').getContext('2d') : null;
  if (!ctx) return fallback;
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

export type SeverityPaint = (severity: string) => string;

/** The map's colours for the theme on screen now; read again when it changes. */
export function severityPaint(): SeverityPaint {
  const resolved = new Map(
    [...Object.entries(TONE), ['', OTHER] as const].map(([key, tone]) => [
      key,
      resolveToken(tone.token, tone.fallback),
    ])
  );
  return (severity) => resolved.get(TONE[severity] ? severity : '') ?? OTHER.fallback;
}
