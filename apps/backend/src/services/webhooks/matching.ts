/**
 * Decide whether a subscription's event-type filter matches a given event type.
 *
 * Semantics (locked design):
 * - An empty filter array means "ALL event types" — every event matches.
 * - A non-empty array matches only when the event type is listed.
 *
 * Defensive: non-string entries in the persisted JSON are ignored.
 */
export function filterMatches(eventTypeFilters: unknown, eventType: string): boolean {
  if (!Array.isArray(eventTypeFilters) || eventTypeFilters.length === 0) {
    return true;
  }
  return eventTypeFilters.some((t) => typeof t === 'string' && t === eventType);
}

/**
 * Compute the next retry time after a FAILED attempt using exponential backoff.
 *
 * Delay = min(2^attemptCount minutes, cap). `attemptCount` is the number of
 * attempts ALREADY made (so the first failure → 2^1 = 2 min, since the row's
 * attemptCount has been incremented to 1 before this is called).
 *
 * Returns a Date `delay` minutes after `now`.
 */
export function computeNextRetryAt(
  attemptCount: number,
  capMinutes: number,
  now: Date = new Date()
): Date {
  const minutes = Math.min(2 ** attemptCount, capMinutes);
  return new Date(now.getTime() + minutes * 60_000);
}
