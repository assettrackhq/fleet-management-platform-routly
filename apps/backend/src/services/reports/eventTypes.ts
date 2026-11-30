/**
 * Event-type picks to the `Event.type` codes they stand for, shared by the
 * events and objects reports so both read a pick the same way.
 *
 * A pick arrives in more than one spelling: the picker's API slugs
 * (`harsh-braking`, `trip-end`), the presets' database codes (`TRIP_END`) and
 * the bare duration bases (`speeding`). The old web builder saved the slugs
 * verbatim, so a scheduled run or a mobile replay of such a config reaches the
 * server unnormalised, and uppercasing alone queried `HARSH-BRAKING` and matched
 * nothing. The rules are the builder's own (`mapEventType` in the web app):
 * dashes and spaces become underscores, the result is uppercased, an explicit
 * `_START`/`_END` is kept, and a bare duration base folds to its completed
 * `_END` event — the one that carries the duration.
 */

const DURATION_BASES: Record<string, string> = {
  TRIP: 'TRIP_END',
  SPEEDING: 'SPEEDING_END',
  IDLE: 'IDLE_END',
  IDLING: 'IDLE_END',
};

export function mapSlugToEventTypes(slug: string): string[] {
  const code = slug
    .trim()
    .replace(/[-\s]+/g, '_')
    .toUpperCase();
  if (code.endsWith('_START') || code.endsWith('_END')) return [code];
  return [DURATION_BASES[code] ?? code];
}
