/**
 * What a layer should hold: only the fields that differ from what the level
 * above already gives. A full copy would freeze today's inherited values into
 * the layer, and a later change above would never reach it.
 */
export function layerDiff<T extends object>(draft: T, inherited: T): Partial<T> {
  const diff: Record<string, unknown> = {};
  const above = inherited as Record<string, unknown>;
  for (const [key, value] of Object.entries(draft)) {
    if (JSON.stringify(value) !== JSON.stringify(above[key])) diff[key] = value;
  }
  return diff as Partial<T>;
}
