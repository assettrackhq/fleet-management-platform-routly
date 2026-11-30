import type { VehiclePosition } from '@routly/shared';

/**
 * The mock's own derivation, in the words the summary counts by.
 *
 * It reads ignition rather than the asset class because the fixtures do not
 * fake one for a towed asset: a trailer reports no ignition, so this answers
 * `moving` or `stopped` for it and never `idle`, which is the rule in
 * `@routly/shared` arrived at from the data instead of asserted over it.
 */
export function statusOf(
  p: VehiclePosition | null | undefined
): 'moving' | 'idle' | 'stopped' | 'offline' {
  if (!p) return 'offline';
  if (Date.now() - new Date(p.timestamp).getTime() > 10 * 60_000) return 'offline';
  if (p.speed > 5) return 'moving';
  if (p.ignition) return 'idle';
  return 'stopped';
}
