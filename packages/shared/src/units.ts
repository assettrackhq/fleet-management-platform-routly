/**
 * Unit conversions, in one place.
 *
 * The phone and the browser both show a reader's own units, and both had the
 * factors written out longhand — `0.621371` here, another literal there — so a
 * correction in one never reached the other. A factor with a name is also a
 * factor that says which direction it goes: miles per kilometre, gallons per
 * litre, never the reciprocal by accident.
 */

/** Miles in a kilometre. */
export const MI_PER_KM = 0.621371;

/** US gallons in a litre. */
export const GAL_PER_LITER = 0.264172;

export function kmToMi(km: number): number {
  return km * MI_PER_KM;
}

export function litersToGal(liters: number): number {
  return liters * GAL_PER_LITER;
}
