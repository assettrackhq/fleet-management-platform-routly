import {
  eventTypeOfSlug,
  isCalculatorOwnedSlug,
  parseDisplayConfig,
  SYSTEM_STATE_SLUGS,
} from '@routly/shared';
import type { ActiveState, AssembleInput, LiveStatus } from './types.js';

/** Derived status to its system slug. Parked stays parked here; the table
  calls the same thing stopped, which is a display concern. */
export function systemSlugForStatus(status: LiveStatus): string {
  return status === 'idle' ? 'idling' : status;
}

function visible(display: { showOnMap: boolean; showInUnitList: boolean }): boolean {
  return display.showOnMap || display.showInUnitList;
}

/**
 * Whether a POINT type holds: the vehicle's last event is of that type and
 * no older than the hold window. The rule the board draws by and `state=`
 * filters by, so the two cannot disagree.
 */
export function isPointHeld(
  slug: string,
  holdMinutes: number,
  lastEvent: { type: string; timestamp: string } | null | undefined,
  now: number
): boolean {
  const holdMs = holdMinutes * 60_000;
  if (holdMs <= 0 || !lastEvent) return false;
  if (lastEvent.type !== eventTypeOfSlug(slug)) return false;
  const at = new Date(lastEvent.timestamp).getTime();
  // A clock ahead of ours would otherwise light the state until real time
  // caught up with the stamp: an event that has not happened yet holds
  // nothing.
  return !Number.isNaN(at) && at <= now && now - at <= holdMs;
}

/**
 * The vehicle's active states, highest priority first. Only types flagged
 * for the map or the unit list are included — the rest still open rows and
 * fire alerts, they just do not draw.
 */
export function assembleActiveStates(input: AssembleInput): ActiveState[] {
  const { status, statusSince = null, openStates, lastEvent, displays, now = Date.now() } = input;
  const states: ActiveState[] = [];
  const seen = new Set<string>();

  const push = (slug: string, since: string | null, fallbackName?: string) => {
    if (seen.has(slug)) return;
    seen.add(slug);
    const known = displays.get(slug);
    const display = known?.display ?? parseDisplayConfig(null);
    if (known && !visible(display)) return;
    states.push({
      slug,
      name: known?.name ?? fallbackName ?? slug,
      since,
      color: display.color ?? null,
      icon: display.icon ?? null,
      priority: display.priority,
      showOnMap: display.showOnMap,
      showInUnitList: display.showInUnitList,
    });
  };

  // The derived state first by construction; priority still decides the winner.
  push(systemSlugForStatus(status), statusSince, status);

  const visits = openStates.filter((row) => row.type === 'geofence-visit');
  if (visits.length > 0) {
    const since = visits.map((row) => row.begin.getTime()).sort((a, b) => a - b)[0];
    push('in-geofence', new Date(since as number).toISOString());
  }

  for (const row of openStates) {
    const known = displays.get(row.type);
    // Calculator intervals without a configured type (trip, idle, speeding,
    // parking, stop) have no display settings and stay out: their slugs are
    // owned by the calculators, not by Event setup. The explicit check also
    // keeps a custom type that reused such a slug from wearing calculator
    // rows it never opened.
    if (known?.stateMode !== 'STATEFUL' || isCalculatorOwnedSlug(row.type)) continue;
    // System states derive from telemetry above. The offline monitor's open
    // row lags a returning vehicle by a message at most, and must not paint
    // it offline in that gap.
    if ((SYSTEM_STATE_SLUGS as readonly string[]).includes(row.type)) continue;
    push(row.type, row.begin.toISOString());
  }

  if (lastEvent) {
    for (const known of displays.values()) {
      if (known.stateMode !== 'POINT') continue;
      if (!isPointHeld(known.slug, known.display.holdMinutes, lastEvent, now)) continue;
      push(known.slug, lastEvent.timestamp);
    }
  }

  states.sort((a, b) => b.priority - a.priority || (a.slug < b.slug ? -1 : 1));
  return states;
}

/** The state the marker draws: the highest-priority active one. */
export function primaryStateOf(states: ActiveState[]): ActiveState | null {
  return states[0] ?? null;
}
