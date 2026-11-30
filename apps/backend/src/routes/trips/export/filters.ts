/** The ids every pool agrees on. Each pool alone is a no-op. */
export function intersectAll(pools: string[][]): string[] {
  const [first, ...rest] = pools;
  if (!first) return [];
  const sets = rest.map((pool) => new Set(pool));
  return first.filter((id) => sets.every((set) => set.has(id)));
}
