/**
 * The vehicle page's tabs, in the order they read (spec V6).
 *
 * The route validates `?tab=` against this list, so a hand-edited link falls
 * back to the overview rather than to an empty page.
 */
export const VEHICLE_TABS = [
  'overview',
  'trips',
  'events',
  'fuel',
  'driving',
  'data',
  'maintenance',
  'device',
  // The record's own history and notes: the tabs its side panel has, so
  // expanding the panel on either lands on the same tab here.
  'timeline',
  'notes',
] as const;

export type VehicleTab = (typeof VEHICLE_TABS)[number];

interface TabScope {
  /** An `UNPOWERED` asset: no engine, so no driving score. */
  towed: boolean;
  /** A fuel reading in the live state; a trailer with a tank sensor keeps its tab. */
  hasFuelSensor: boolean;
}

/**
 * The tabs this vehicle has (spec V7): a trailer drops fuel and driving unless
 * it reports fuel. Data is everyone's; its raw sections gate themselves.
 */
export function visibleTabs({ towed, hasFuelSensor }: TabScope): VehicleTab[] {
  if (!towed || hasFuelSensor) return [...VEHICLE_TABS];
  return VEHICLE_TABS.filter((tab) => tab !== 'fuel' && tab !== 'driving');
}

/** The tab to show: the one asked for if this vehicle has it, otherwise the overview. */
export function resolveTab(requested: string | undefined, visible: readonly VehicleTab[]) {
  return visible.find((tab) => tab === requested) ?? 'overview';
}
