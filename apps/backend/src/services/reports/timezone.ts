/** A local calendar encoded in UTC fields, for calendar arithmetic only. */
export function wallClock(instant: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return new Date(
    Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute'),
      part('second')
    )
  );
}

/**
 * IANA conversion without a new date dependency. At a fold choose the first
 * occurrence; at a gap move forward by the gap, as Temporal's compatible mode.
 * Probe both sides of the date so offsets include a DST or date-line change.
 */
export function wallToInstant(wall: Date, timeZone: string): Date {
  const stamp = wall.getTime();
  const offsets = new Set<number>();
  for (const hours of [-36, 0, 36]) {
    const sample = new Date(stamp + hours * 3_600_000);
    offsets.add(wallClock(sample, timeZone).getTime() - sample.getTime());
  }
  const candidates = [...offsets]
    .map((offset) => new Date(stamp - offset))
    .sort((a, b) => a.getTime() - b.getTime());
  const exact = candidates.find((candidate) => wallClock(candidate, timeZone).getTime() === stamp);
  if (exact) return exact;
  const forward = candidates.filter(
    (candidate) => wallClock(candidate, timeZone).getTime() > stamp
  );
  forward.sort((a, b) => wallClock(a, timeZone).getTime() - wallClock(b, timeZone).getTime());
  if (!forward[0]) throw new Error(`Cannot resolve local report time in ${timeZone}`);
  return forward[0];
}

export function localDay(date: Date, timeZone: string): string {
  return wallClock(date, timeZone).toISOString().slice(0, 10);
}
