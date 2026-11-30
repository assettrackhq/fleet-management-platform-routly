/**
 * The row that `FleetSummary` and `StatBand` are both built from: FleetSight's
 * metric row, where every figure is a card of its own on the page ground.
 *
 * Flex with wrap and grow, not an `auto-fit` grid. The grid kept every column
 * the same width and left the tail of the last row empty — five figures at
 * 1000px came out as three and two with a card-sized hole beside the two. Here
 * a row that wraps shares the whole width among what landed on it, so there
 * is never a hole, only wider cards.
 *
 * `--band-min` is the narrowest a card may get before the row wraps; the
 * caller sets it from the longest label it carries. On a phone it is half the
 * row, so the cards go two to a line and an odd last one takes the full width.
 */
export const BAND =
  'flex flex-wrap gap-3 [--band-min:11rem] max-sm:[--band-min:calc(50%-0.375rem)]';

/** Every cell in a `BAND`: a card that grows to share its row. */
export const BAND_CELL =
  'min-w-0 grow basis-(--band-min) rounded-lg border border-border bg-card p-4 shadow-xs';
