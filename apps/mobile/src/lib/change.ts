/**
 * What a figure did against the one before it.
 *
 * Separate from the chip that draws it because the decisions here are the
 * whole point and none of them are about pixels: whether there is a comparison
 * to make at all, whether the move is big enough to be a move, and whether up
 * is good news. That last one is not a property of the number — fuel rising is
 * bad and a score rising is good — and conflating direction with goodness is
 * how a dashboard ends up painting a fuel rise green.
 */

export type Change =
  /** Nothing to compare against, or a previous period of zero to divide by. */
  | { kind: 'unknown' }
  /** Moved by less than a point. Noise dressed as a trend is worse than silence. */
  | { kind: 'unchanged' }
  | { kind: 'moved'; percent: number; isUp: boolean; isGood: boolean };

/** Below this a change is not worth drawing. */
const FLOOR = 1;

export function changeBetween(
  current: number | null | undefined,
  previous: number | null | undefined,
  higherIsBetter = false
): Change {
  if (current == null || previous == null || previous === 0) return { kind: 'unknown' };

  const percent = ((current - previous) / Math.abs(previous)) * 100;
  if (!Number.isFinite(percent)) return { kind: 'unknown' };
  if (Math.abs(percent) < FLOOR) return { kind: 'unchanged' };

  const isUp = percent > 0;
  return { kind: 'moved', percent, isUp, isGood: isUp === higherIsBetter };
}

/**
 * Above this a percentage stops being a trend and starts being an artefact of
 * a near-empty period before it. Five times as much is the boundary.
 */
const MULTIPLE_ABOVE = 400;

/**
 * `+12%`, `−4.2%` — one decimal only while it would say something.
 *
 * Past a certain size a percentage is false precision: a fleet's first full
 * week is measured against a week it barely existed in, and the distance chip
 * reads "+844%", which sounds like a finding and is really "there was nothing
 * there before". Large rises are said as a multiple instead, which
 * is the same fact without the four significant figures. A fall cannot run
 * away like that — it stops at −100% — so it stays a percentage.
 */
export function formatChange(percent: number): string {
  if (percent >= MULTIPLE_ABOVE) return `×${(1 + percent / 100).toFixed(1)}`;
  const size = Math.abs(percent);
  return `${percent > 0 ? '+' : '−'}${size.toFixed(size < 10 ? 1 : 0)}%`;
}
