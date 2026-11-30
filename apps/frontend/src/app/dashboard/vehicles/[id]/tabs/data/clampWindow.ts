const DAY_MS = 24 * 60 * 60 * 1000;

export interface ClampedWindow {
  from: string;
  to: string;
  /** True when the page's period was longer and only its last `days` are shown. */
  clamped: boolean;
}

/**
 * The page's period cut to its last `days`, for an endpoint with a window
 * limit. The end is kept, and capped at now: the newest data is what someone
 * opening a log or a chart is after, and a window running into tomorrow
 * spends the allowance on nothing.
 */
export function clampWindow(
  range: { from: string; to: string },
  days: number,
  now = Date.now()
): ClampedWindow {
  const to = Math.min(Date.parse(range.to), now);
  const from = Date.parse(range.from);
  const earliest = to - days * DAY_MS;
  return {
    from: new Date(Math.max(from, earliest)).toISOString(),
    to: new Date(to).toISOString(),
    clamped: from < earliest,
  };
}
