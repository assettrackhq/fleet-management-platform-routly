/**
 * Builds a value the first time it is asked for, then hands back the same one.
 *
 * The seeded fleet is large, and every dataset built at module load runs on the
 * main thread before the demo can paint, whichever page the visitor opened.
 * Wrapping one in `lazy` moves that cost to the first handler that needs it.
 */
export function lazy<T>(build: () => T): () => T {
  let value: T;
  let built = false;
  return () => {
    if (!built) {
      value = build();
      built = true;
    }
    return value;
  };
}
