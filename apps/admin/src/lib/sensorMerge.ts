import type { SensorDefinitions, TrackerMapping } from './types';

/**
 * The organisation rung merged over the system rung, by sensor name.
 *
 * A sensor shown as inherited comes from the system document every fleet
 * shares; anything else is this fleet's own override. The draft — present only
 * once somebody edits — replaces the saved organisation document wholesale,
 * which is what makes removing an override reveal the system value again.
 */
export function mergeSensorDefinitions(
  mapping: TrackerMapping | undefined,
  draft: SensorDefinitions | null
): { inherited: SensorDefinitions; definitions: SensorDefinitions; merged: SensorDefinitions } {
  const inherited = mapping?.system?.definitions ?? {};
  const definitions = draft ?? mapping?.organization?.definitions ?? {};
  return { inherited, definitions, merged: { ...inherited, ...definitions } };
}

/** True when the row on screen comes from the system rung, not the fleet's. */
export function isInheritedSensor(definitions: SensorDefinitions, name: string): boolean {
  return !(name in definitions);
}
