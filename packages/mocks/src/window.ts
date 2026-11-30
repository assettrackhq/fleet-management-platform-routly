/**
 * A stable number in [0, 1) from a string.
 *
 * For figures that have to stay put across reloads without being drawn from
 * the shared `faker` sequence, whose every extra draw would hand the seeded
 * fleet different plates: a fill's day, a trip's fuel, an eco score.
 */
export function seedOf(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 100000) / 100000;
}
