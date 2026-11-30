import type { VehicleResponse } from '../contractSupport';

/** Stable noise per vehicle and moment, and what kind of vehicle it is. */

export type Kind = 'truck' | 'reefer' | 'van' | 'pickup' | 'trailer';

/** FNV-1a: a stable 32-bit seed per string. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** One mulberry32 step, as `seeded.ts` uses: uniform in [0, 1). */
function unit(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const noise = (key: string, slot: number) => unit(hash(key) ^ Math.imul(slot, 0x9e3779b1));
export const round = (value: number, digits = 0) => Number(value.toFixed(digits));

export function kindOf(vehicle: VehicleResponse): Kind {
  if (vehicle.assetClass === 'UNPOWERED') return 'trailer';
  const group = vehicle.group?.name ?? '';
  if (group === 'Cold chain') return 'reefer';
  if (group === 'Last-mile delivery') return 'van';
  if (group === 'Service & support') return 'pickup';
  return 'truck';
}
