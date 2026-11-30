import { hash } from './vehicleData/seed';

/** Stable UUID-shaped fixture ids, shared wherever a demo row is referenced. */
export function fixtureUuid(key: string): string {
  const hex = [0, 1, 2, 3]
    .map((part) => hash(`${part}:${key}`).toString(16).padStart(8, '0'))
    .join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
