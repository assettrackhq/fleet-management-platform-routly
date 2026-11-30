import { groups } from './data/fleet';

type Layer = Record<string, unknown>;

/** The kinds the demo layers per group and unit; the rest have the fleet's layer only. */
export const LAYERED_KINDS = new Set(['trip', 'fuel']);

const store = new Map<string, Map<string, Layer>>();

/** Each group's or unit's own layer of a kind, kept for the visit. */
export function layersOf(kind: string, scope: 'GROUP' | 'VEHICLE'): Map<string, Layer> {
  const key = `${kind}:${scope}`;
  let layers = store.get(key);
  if (!layers) {
    layers = new Map();
    store.set(key, layers);
  }
  return layers;
}

// The long-haul group drains bigger tanks, so it is slower to call a drop a
// drain: the Fuel section of its trucks shows a value inherited from a group.
const longHaul = groups.find((g) => g.name === 'Long-haul');
if (longHaul) {
  layersOf('fuel', 'GROUP').set(longHaul.id, { minDrainLiters: 10, drainTimeThresholdMs: 600_000 });
}
