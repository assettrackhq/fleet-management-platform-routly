/**
 * Active states: what is on right now, for the map and the unit list.
 *
 * Three sources feed one answer. System states (moving, idling, parked,
 * offline) derive from live telemetry at read time — no messages, no rows,
 * which is the only thing that works for offline. In-geofence reads the open
 * `geofence-visit` intervals the calculators write. Configured STATEFUL
 * types read their open Activity rows, and POINT types with a hold window
 * read the last event. One bounded open-interval lookup covers the fleet;
 * positions and the last event are already loaded by the caller.
 *
 * Split three ways behind this barrel: the shapes and the assembly, the
 * database reads, and what `?state=` resolves to.
 */

export { assembleActiveStates, primaryStateOf, systemSlugForStatus } from './assemble.js';
export { stateCatalog } from './catalog.js';
export {
  holdsConfigured,
  matchesStatus,
  narrowWhereToOpenStates,
  resolveStateFilter,
  scopeToStates,
} from './filter.js';
export { loadOpenStates, loadStateDisplays } from './load.js';
export type { LiveStatus, StateDisplay, StatusMatch } from './types.js';
