import { isCalculatorOwnedSlug, SYSTEM_STATE_SLUGS } from '@routly/shared';
import type { StateCatalogEntry, StateDisplay } from './types.js';

/**
 * Every state a vehicle of this organization can be in, as the legend and the
 * state filter list them.
 *
 * The same three sources `assembleActiveStates` reads, without a vehicle: the
 * system states, configured STATEFUL types, and POINT types that hold. A type
 * flagged for neither the map nor the unit list is left out, as it is from the
 * vehicles; a calculator-owned slug never draws, so it is not offered either.
 */
export function stateCatalog(displays: Map<string, StateDisplay>): StateCatalogEntry[] {
  const entries: StateCatalogEntry[] = [];
  for (const known of displays.values()) {
    const { display } = known;
    if (!display.showOnMap && !display.showInUnitList) continue;
    const isSystem = (SYSTEM_STATE_SLUGS as readonly string[]).includes(known.slug);
    const isHeld =
      (known.stateMode === 'STATEFUL' && !isCalculatorOwnedSlug(known.slug)) ||
      (known.stateMode === 'POINT' && display.holdMinutes > 0);
    if (!isSystem && !isHeld) continue;
    entries.push({
      slug: known.slug,
      name: known.name,
      color: display.color ?? null,
      icon: display.icon ?? null,
      priority: display.priority,
      showOnMap: display.showOnMap,
      showInUnitList: display.showInUnitList,
    });
  }
  return entries.sort((a, b) => b.priority - a.priority || (a.slug < b.slug ? -1 : 1));
}
