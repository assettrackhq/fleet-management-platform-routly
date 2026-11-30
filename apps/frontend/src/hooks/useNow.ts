import { useEffect, useState } from 'react';

/**
 * The current time, as a value a component can render purely.
 *
 * Reading `Date.now()` during render makes a component impure: the same props
 * produce different output depending on when React happens to call it, which is
 * what `react-hooks/purity` objects to and what makes memoisation unsound.
 *
 * It is also a bug in its own right, and the more interesting half. A "last
 * report: 5 minutes ago" or "licence expired" computed at render time is frozen
 * until something unrelated re-renders the component — so a page left open goes
 * on claiming five minutes for an hour. Taking the clock from state fixes the
 * staleness as well as the purity.
 *
 * Pick the coarsest interval that still looks alive: a minute for "n minutes
 * ago", an hour for anything measured in days. Every consumer of the same
 * interval still gets its own timer, which is fine at this scale — a handful of
 * timers, not one per row.
 */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}

/** An hour, for things measured in days — licence expiry, service intervals. */
export const HOURLY = 60 * 60 * 1000;
